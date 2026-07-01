import { Injectable, inject, signal } from '@angular/core';
import { FileCategory } from '../models/mapping.models';
import { WorkbookPreview } from '../models/review-context.models';
import { BusinessValidationService } from './business-validation.service';
import { DataStoreService } from './data-store.service';
import { ExcelService } from './excel.service';
import { AnalyticsService } from './analytics.service';
import { MappingService } from './mapping.service';
import { UploadSessionService } from './upload-session.service';
import { WorkbookUploadService } from './workbook-upload.service';

@Injectable({ providedIn: 'root' })
export class ManagementUploadService {
  private readonly workbook = inject(WorkbookUploadService);
  private readonly session = inject(UploadSessionService);
  private readonly excel = inject(ExcelService);
  private readonly mapping = inject(MappingService);
  private readonly store = inject(DataStoreService);
  private readonly validation = inject(BusinessValidationService);
  private readonly analytics = inject(AnalyticsService);

  readonly loading = this.workbook.loading;
  readonly preview = signal<WorkbookPreview | null>(null);

  /** Parsed workbook — built once during validation, reused on confirm. */
  private cachedAppData: import('../models/data.models').AppData | null = null;

  async validateWorkbook(file: File): Promise<WorkbookPreview> {
    const ingest = await this.workbook.ingestWorkbook(file);

    if (ingest.errors.length) {
      const preview: WorkbookPreview = {
        workbookName: file.name,
        fileSizeLabel: this.workbook.formatFileSize(file.size),
        reviewContext: {
          quarter: '—',
          financialYear: 0,
          quarterLabel: '—',
          startDate: '',
          endDate: '',
          reviewPeriodLabel: '—',
          workbookName: file.name,
          uploadedAt: new Date().toISOString(),
          months: [],
          years: [],
          hasMixedQuarters: false,
          hasMixedYears: false,
        },
        validation: {
          valid: false,
          statusLabel: 'Validation failed',
          issues: ingest.errors.map((e) => ({
            severity: 'error' as const,
            message: this.friendlyError(e),
            fix: 'Correct the workbook and upload again.',
          })),
        },
        rowsImported: 0,
        employeeCount: 0,
        dealerCount: 0,
        ready: false,
      };
      this.preview.set(preview);
      return preview;
    }

    this.workbook.applyDuplicateStrategy('keep-first');
    const data = this.buildFromSession(file.name);
    this.cachedAppData = data;
    const businessValidation = this.validation.validateAppData(data, []);

    const preview: WorkbookPreview = {
      workbookName: file.name,
      fileSizeLabel: this.workbook.formatFileSize(file.size),
      reviewContext: data.reviewContext!,
      validation: businessValidation,
      rowsImported: data.sales.length,
      employeeCount: data.processingSummary?.uniqueEmployees ?? 0,
      dealerCount: data.processingSummary?.uniqueDealers ?? 0,
      ready: businessValidation.valid,
    };

    this.preview.set(preview);
    return preview;
  }

  async confirmGenerate(): Promise<{ success: boolean; message: string }> {
    const current = this.preview();
    if (!current?.ready) {
      return { success: false, message: 'Please resolve validation issues before generating the dashboard.' };
    }

    const data = this.cachedAppData ?? this.buildFromSession(current.workbookName);
    if (!data.sales.length) {
      return {
        success: false,
        message: 'We could not read sales data from your workbook. Please check the Sales sheet.',
      };
    }

    await new Promise<void>((resolve) => queueMicrotask(resolve));
    this.store.setData(data);
    this.cachedAppData = null;
    // Pre-build analytics on upload page so dashboard navigation stays responsive.
    void this.analytics.snapshot();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    return { success: true, message: 'Your management dashboard is ready.' };
  }

  clearPreview(): void {
    this.preview.set(null);
    this.cachedAppData = null;
    this.workbook.clearWorkbook();
  }

  private buildFromSession(workbookName: string) {
    const files = this.session.files();
    const mappings = this.session.mappings();

    for (const [cat, config] of Object.entries(mappings)) {
      if (config) {
        const fileInfo = this.session.getFile(cat as FileCategory);
        const sheet = this.session.getActiveSheet(cat as FileCategory);
        this.mapping.saveMapping(
          cat as FileCategory,
          {
            sheetName: fileInfo?.selectedSheet ?? config.sheetName,
            headerRowIndex: config.headerRowIndex,
            fields: config.fields,
            columnSignature: config.columnSignature,
          },
          sheet?.columns
        );
      }
    }

    return this.excel.buildAppData(files, mappings);
  }

  private friendlyError(raw: string): string {
    if (/required sheet|not found/i.test(raw)) {
      return 'Required worksheets missing: Sales, Collections, and Targets must be present.';
    }
    if (/password|protected/i.test(raw)) {
      return 'Workbook is password-protected. Remove protection and try again.';
    }
    if (/10\s*mb|size/i.test(raw)) {
      return 'Workbook exceeds the 10 MB size limit.';
    }
    if (/blank|no data/i.test(raw)) {
      return 'Workbook contains no usable data.';
    }
    if (/duplicate sheet/i.test(raw)) {
      return 'Duplicate worksheet names found. Rename sheets and try again.';
    }
    return raw;
  }
}
