import { Injectable, inject, signal } from '@angular/core';
import { getCategoryConfig } from '../config/file-category.config';
import {
  ColumnMappingConfig,
  FileCategory,
  RawSheet,
  UploadedFileInfo,
} from '../models/mapping.models';
import {
  DuplicateStrategy,
  WorkbookIngestResult,
} from '../models/workbook.models';
import { ExcelService } from './excel.service';
import { MappingService } from './mapping.service';
import { SheetDetectionService } from './sheet-detection.service';
import { UploadSessionService } from './upload-session.service';
import { WorkbookValidationService } from './workbook-validation.service';

@Injectable({ providedIn: 'root' })
export class WorkbookUploadService {
  private readonly excel = inject(ExcelService);
  private readonly detection = inject(SheetDetectionService);
  private readonly validation = inject(WorkbookValidationService);
  private readonly mappingSvc = inject(MappingService);
  private readonly session = inject(UploadSessionService);

  readonly ingestResult = signal<WorkbookIngestResult | null>(null);
  readonly loading = signal(false);
  readonly duplicateStrategy = signal<DuplicateStrategy>('keep-first');

  async ingestWorkbook(file: File): Promise<WorkbookIngestResult> {
    this.loading.set(true);

    try {
      const validation = this.excel.validateFile(file);
      if (!validation.valid) {
        return this.failResult(file, [validation.message]);
      }

      let sheets: RawSheet[];
      try {
        sheets = await this.excel.parseRawFile(file);
      } catch (err) {
        const msg = this.parseErrorMessage(err);
        return this.failResult(file, [msg]);
      }

      if (!sheets.length) {
        return this.failResult(file, ['Workbook contains no worksheets.']);
      }

      const duplicateSheetNames = this.findDuplicateSheetNames(sheets);
      if (duplicateSheetNames.length) {
        return this.failResult(file, [
          `Duplicate sheet names found: ${duplicateSheetNames.join(', ')}. Rename sheets and try again.`,
        ]);
      }

      const nonBlankSheets = sheets.filter(
        (s) => s.rawRows.length && !s.rawRows.every((row) => row.every((c) => !c.trim()))
      );
      if (!nonBlankSheets.length) {
        return this.failResult(file, ['Workbook has no data — all worksheets are blank.']);
      }

      const { matches, unmatched, blankSheets, duplicateAssignments } =
        this.detection.detectSheets(sheets);

      const errors: string[] = [];
      const warnings: string[] = [...duplicateAssignments];

      if (blankSheets.length) {
        warnings.push(`${blankSheets.length} blank worksheet(s) ignored`);
      }
      if (unmatched.length) {
        warnings.push(`Unrelated sheet(s) ignored: ${unmatched.join(', ')}`);
      }

      const V1_REQUIRED: FileCategory[] = ['sales', 'collections', 'targets'];
      const V1_OPTIONAL: FileCategory[] = ['aging'];
      const v1Matches = matches.filter(
        (m) => V1_REQUIRED.includes(m.category) || V1_OPTIONAL.includes(m.category)
      );
      const deferred = matches.filter(
        (m) => !V1_REQUIRED.includes(m.category) && !V1_OPTIONAL.includes(m.category)
      );
      if (deferred.length) {
        warnings.push(
          `Additional worksheets (${deferred.map((m) => m.sheetName).join(', ')}) are not used in this version`
        );
      }

      const detectedCategories = v1Matches.map((m) => m.category);
      const { missingRequired, missingOptional } =
        this.validation.getMissingCategories(detectedCategories);

      if (missingRequired.length) {
        const labels = missingRequired.map((c) => getCategoryConfig(c)?.label ?? c);
        errors.push(`Required sheet(s) not found: ${labels.join(', ')}`);
      }

      for (const cat of missingOptional) {
        const label = getCategoryConfig(cat)?.label ?? cat;
        warnings.push(`${label} sheet not found (optional)`);
      }

      const uploadedAt = new Date().toISOString();
      const detectedSheets = this.detection.buildDetectedSheetInfos(sheets);

      if (errors.length) {
        const result = this.buildResult({
          file,
          uploadedAt,
          sheets,
          detectedSheets,
          missingRequired,
          missingOptional,
          unmatchedSheets: unmatched,
          rowStats: [],
          errors,
          warnings,
          canProcess: false,
          needsManualMapping: false,
          readyToProcess: false,
        });
        this.ingestResult.set(result);
        return result;
      }

      this.session.clear();
      const mappings: Partial<Record<FileCategory, ColumnMappingConfig>> = {};
      const rowStats: WorkbookIngestResult['rowStats'] = [];

      for (const match of v1Matches) {
        const fileInfo = this.buildCategoryFileInfo(
          match.category,
          file.name,
          uploadedAt,
          sheets,
          match.sheetName
        );

        this.session.setFile(fileInfo);

        let activeSheet = this.session.getActiveSheet(match.category);
        if (!activeSheet) continue;

        const updated = this.excel.applyHeaderToSheet(activeSheet);
        if (!updated.headerApplied || !updated.columns.length) {
          warnings.push(
            `${getCategoryConfig(match.category)?.label}: could not detect headers — manual header selection required`
          );
          this.session.updateSheet(match.category, updated);
          continue;
        }

        this.session.updateSheet(match.category, updated);
        activeSheet = updated;

        const mapping = this.mappingSvc.resolveMapping(
          match.category,
          updated.columns,
          match.sheetName,
          updated.headerRowIndex,
          file.name
        );
        this.session.setMapping(match.category, mapping);
        mappings[match.category] = mapping;

        rowStats.push(this.validation.buildSheetRowStats(match.category, activeSheet, mapping));
      }

      warnings.push(...this.validation.collectInvalidRowWarnings(rowStats));

      const needsManualMapping = rowStats.some((s) => !s.mappingComplete);
      if (needsManualMapping) {
        warnings.push('Some sheets need manual column mapping before processing');
      }

      const canProcess = missingRequired.length === 0;
      const readyToProcess =
        canProcess && this.session.allHeadersApplied() && !needsManualMapping;

      const result = this.buildResult({
        file,
        uploadedAt,
        sheets,
        detectedSheets,
        missingRequired,
        missingOptional,
        unmatchedSheets: unmatched,
        rowStats,
        errors,
        warnings,
        canProcess,
        needsManualMapping,
        readyToProcess,
      });

      this.ingestResult.set(result);
      return result;
    } finally {
      this.loading.set(false);
    }
  }

  applyDuplicateStrategy(strategy?: DuplicateStrategy): void {
    const mode = strategy ?? this.duplicateStrategy();
    this.duplicateStrategy.set(mode);

    const files = this.session.files();
    for (const [cat, file] of Object.entries(files)) {
      if (!file) continue;
      const category = cat as FileCategory;
      const mapping = this.session.getMapping(category);
      const sheet = this.session.getActiveSheet(category);
      if (!mapping || !sheet?.headerApplied) continue;

      const filtered = this.validation.filterDuplicates(sheet.rows, category, mapping, mode);
      if (filtered.length === sheet.rows.length) continue;

      this.session.updateSheet(category, { ...sheet, rows: filtered });
    }

    const result = this.ingestResult();
    if (!result) return;

    const rowStats = result.rowStats.map((s) => {
      const sheet = this.session.getActiveSheet(s.category);
      const mapping = this.session.getMapping(s.category);
      if (!sheet || !mapping) return s;
      return this.validation.buildSheetRowStats(s.category, sheet, mapping);
    });

    this.ingestResult.set({ ...result, rowStats });
  }

  clearWorkbook(): void {
    this.ingestResult.set(null);
    this.session.clear();
  }

  refreshRowStats(): void {
    const result = this.ingestResult();
    if (!result) return;

    const rowStats = result.rowStats.map((s) => {
      const sheet = this.session.getActiveSheet(s.category);
      const mapping = this.session.getMapping(s.category);
      if (!sheet) return s;
      return this.validation.buildSheetRowStats(s.category, sheet, mapping);
    });

    const needsManualMapping = rowStats.some((s) => !s.mappingComplete);
    const readyToProcess =
      result.canProcess && this.session.allHeadersApplied() && !needsManualMapping;

    this.ingestResult.set({
      ...result,
      rowStats,
      needsManualMapping,
      readyToProcess,
    });
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  private buildCategoryFileInfo(
    category: FileCategory,
    fileName: string,
    uploadedAt: string,
    allSheets: RawSheet[],
    selectedSheet: string
  ): UploadedFileInfo {
    return {
      category,
      fileName,
      uploadedAt,
      sheets: allSheets,
      selectedSheet,
    };
  }

  private resolveMapping(
    category: FileCategory,
    columns: string[],
    sheetName: string,
    headerRowIndex: number,
    workbookName: string
  ): ColumnMappingConfig {
    return this.mappingSvc.resolveMapping(
      category,
      columns,
      sheetName,
      headerRowIndex,
      workbookName
    );
  }

  private findDuplicateSheetNames(sheets: RawSheet[]): string[] {
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const s of sheets) {
      const key = s.name.toLowerCase();
      if (seen.has(key)) dupes.push(s.name);
      seen.add(key);
    }
    return dupes;
  }

  private parseErrorMessage(err: unknown): string {
    const msg = err instanceof Error ? err.message : String(err);
    if (/password|encrypted|protected/i.test(msg)) {
      return 'This workbook is password-protected. Remove protection and upload again.';
    }
    if (/corrupt|invalid|unsupported/i.test(msg)) {
      return 'The workbook appears corrupted or unsupported. Try re-saving as .xlsx.';
    }
    return 'Failed to read workbook. Ensure it is a valid .xlsx or .xls file.';
  }

  private failResult(file: File, errors: string[]): WorkbookIngestResult {
    const result: WorkbookIngestResult = {
      fileName: file.name,
      fileSize: file.size,
      fileSizeLabel: this.formatFileSize(file.size),
      uploadedAt: new Date().toISOString(),
      sheetCount: 0,
      detectedSheets: [],
      missingRequired: [],
      missingOptional: [],
      unmatchedSheets: [],
      rowStats: [],
      errors,
      warnings: [],
      canProcess: false,
      needsManualMapping: false,
      readyToProcess: false,
    };
    this.ingestResult.set(result);
    return result;
  }

  private buildResult(params: {
    file: File;
    uploadedAt: string;
    sheets: RawSheet[];
    detectedSheets: WorkbookIngestResult['detectedSheets'];
    missingRequired: FileCategory[];
    missingOptional: FileCategory[];
    unmatchedSheets: string[];
    rowStats: WorkbookIngestResult['rowStats'];
    errors: string[];
    warnings: string[];
    canProcess: boolean;
    needsManualMapping: boolean;
    readyToProcess: boolean;
  }): WorkbookIngestResult {
    return {
      fileName: params.file.name,
      fileSize: params.file.size,
      fileSizeLabel: this.formatFileSize(params.file.size),
      uploadedAt: params.uploadedAt,
      sheetCount: params.sheets.length,
      detectedSheets: params.detectedSheets,
      missingRequired: params.missingRequired,
      missingOptional: params.missingOptional,
      unmatchedSheets: params.unmatchedSheets,
      rowStats: params.rowStats,
      errors: params.errors,
      warnings: params.warnings,
      canProcess: params.canProcess,
      needsManualMapping: params.needsManualMapping,
      readyToProcess: params.readyToProcess,
    };
  }
}
