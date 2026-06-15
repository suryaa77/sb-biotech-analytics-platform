import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatStepperModule } from '@angular/material/stepper';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { FILE_CATEGORIES } from '../../core/config/file-category.config';
import {
  ColumnMappingConfig,
  FileCategory,
  UploadedFileInfo,
} from '../../core/models/mapping.models';
import { DataStoreService } from '../../core/services/data-store.service';
import { ExcelService } from '../../core/services/excel.service';
import { MappingService } from '../../core/services/mapping.service';
import { UploadSessionService } from '../../core/services/upload-session.service';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSnackBarModule,
    MatStepperModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTableModule,
    MatTabsModule,
    MatChipsModule,
    PageHeaderComponent,
    DatePipe,
    DecimalPipe,
    RouterLink,
  ],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss',
})
export class UploadComponent {
  readonly Math = Math;
  private readonly excel = inject(ExcelService);
  readonly store = inject(DataStoreService);
  readonly session = inject(UploadSessionService);
  private readonly mappingSvc = inject(MappingService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  readonly categories = FILE_CATEGORIES;
  readonly sessionFiles = this.session.files;
  readonly sessionMappings = this.session.mappings;
  readonly lastUpload = this.store.uploadedAt;
  readonly hasProcessedData = this.store.hasData;

  readonly loadingCategory = signal<FileCategory | null>(null);

  readonly uploadedList = computed(() => {
    const files = this.sessionFiles();
    return this.categories
      .filter((c) => files[c.category])
      .map((c) => ({ config: c, file: files[c.category]! }));
  });

  readonly canProceedToHeader = computed(() => this.uploadedList().length > 0);
  readonly canProceedToMapping = computed(() => this.session.allHeadersApplied());
  readonly canProceedToPreview = computed(() => {
    if (!this.session.allHeadersApplied()) return false;
    return this.uploadedList().every(
      (item) => !!this.session.getMapping(item.config.category)
    );
  });

  readonly previewData = computed(() => {
    const files = this.sessionFiles();
    const mappings = this.sessionMappings();
    const result: {
      category: FileCategory;
      label: string;
      rows: Record<string, unknown>[];
    }[] = [];

    for (const cat of this.categories) {
      const file = files[cat.category];
      const mapping = mappings[cat.category];
      if (!file || !mapping) continue;

      const rows = this.excel.getPreviewRows(file, mapping, 20);
      if (!rows.length) continue;

      result.push({ category: cat.category, label: cat.label, rows });
    }
    return result;
  });

  async onCategoryFileSelected(category: FileCategory, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    await this.uploadCategoryFile(category, file);
  }

  async onCategoryDrop(category: FileCategory, event: DragEvent): Promise<void> {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file) await this.uploadCategoryFile(category, file);
  }

  private async uploadCategoryFile(category: FileCategory, file: File): Promise<void> {
    const validation = this.excel.validateFile(file);
    if (!validation.valid) {
      this.snackBar.open(validation.message, 'Close', { duration: 4000 });
      return;
    }

    this.loadingCategory.set(category);
    try {
      const sheets = await this.excel.parseRawFile(file);
      if (!sheets.length || sheets.every((s) => !s.rawRows.length)) {
        this.snackBar.open('No data found in file.', 'Close', { duration: 4000 });
        return;
      }

      const selectedSheet = sheets[0].name;
      const info: UploadedFileInfo = {
        category,
        fileName: file.name,
        uploadedAt: new Date().toISOString(),
        sheets,
        selectedSheet,
      };

      this.session.setFile(info);
      this.session.clearMapping(category);

      const rowCount = sheets[0].rawRows.length;
      this.snackBar.open(
        `${file.name}: ${sheets.length} sheet(s), ${rowCount} raw row(s) loaded`,
        'OK',
        { duration: 4000 }
      );
    } catch {
      this.snackBar.open('Failed to read Excel file.', 'Close', { duration: 4000 });
    } finally {
      this.loadingCategory.set(null);
    }
  }

  onSheetChange(category: FileCategory, sheetName: string): void {
    this.session.setSelectedSheet(category, sheetName);
    const sheet = this.session.getActiveSheet(category);
    if (sheet && !sheet.headerApplied) {
      const suggested = this.excel.suggestHeaderRow(sheet.rawRows);
      this.session.setHeaderRowIndex(category, suggested);
    }
  }

  onHeaderRowSelect(category: FileCategory, rowIndex: number): void {
    if (rowIndex < 0) return;
    this.session.setHeaderRowIndex(category, rowIndex);
  }

  applyHeaderRow(category: FileCategory): void {
    const sheet = this.session.getActiveSheet(category);
    const file = this.session.getFile(category);
    if (!sheet || !file) return;

    const updated = this.excel.applyHeaderToSheet(sheet);
    if (!updated.headerApplied || !updated.columns.length) {
      this.snackBar.open('Could not build columns from selected row. Pick a different header row.', 'Close', {
        duration: 4000,
      });
      return;
    }

    this.session.updateSheet(category, updated);

    const saved = this.mappingSvc.getMapping(category);
    const headerRowIndex = updated.headerRowIndex;
    if (saved?.headerRowIndex === headerRowIndex && saved.sheetName === file.selectedSheet) {
      const fields: Record<string, string> = {};
      for (const [key, col] of Object.entries(saved.fields)) {
        fields[key] = updated.columns.includes(col) ? col : '';
      }
      this.session.setMapping(category, {
        sheetName: file.selectedSheet,
        headerRowIndex,
        fields,
      });
    } else {
      const suggested = this.mappingSvc.suggestMapping(
        category,
        updated.columns,
        file.selectedSheet,
        headerRowIndex
      );
      this.session.setMapping(category, suggested);
    }

    this.snackBar.open(
      `Header applied: ${updated.columns.length} columns, ${updated.rows.length} data rows`,
      '',
      { duration: 3000 }
    );
  }

  applyAllHeaders(): void {
    for (const item of this.uploadedList()) {
      const sheet = this.session.getActiveSheet(item.config.category);
      if (sheet && !sheet.headerApplied) {
        this.applyHeaderRow(item.config.category);
      }
    }
  }

  onMappingChange(category: FileCategory, fieldKey: string, sourceColumn: string): void {
    const current = this.session.getMapping(category);
    const file = this.session.getFile(category);
    if (!current || !file) return;

    this.session.setMapping(category, {
      ...current,
      fields: { ...current.fields, [fieldKey]: sourceColumn },
    });
  }

  getColumnsForCategory(category: FileCategory): string[] {
    return this.session.getActiveSheet(category)?.columns ?? [];
  }

  getDetectedColumns(category: FileCategory): string[] {
    return this.getColumnsForCategory(category);
  }

  getRawPreviewRows(category: FileCategory): string[][] {
    const sheet = this.session.getActiveSheet(category);
    if (!sheet) return [];
    return this.excel.getRawPreviewRows(sheet);
  }

  getRawColumnCount(category: FileCategory): number {
    const sheet = this.session.getActiveSheet(category);
    if (!sheet) return 0;
    return this.excel.getRawColumnCount(sheet);
  }

  getHeaderRowIndex(category: FileCategory): number {
    return this.session.getActiveSheet(category)?.headerRowIndex ?? 0;
  }

  getRawRowCount(category: FileCategory): number {
    return this.session.getActiveSheet(category)?.rawRows.length ?? 0;
  }

  isHeaderApplied(category: FileCategory): boolean {
    return this.session.getActiveSheet(category)?.headerApplied ?? false;
  }

  getColumnLetters(count: number): string[] {
    return Array.from({ length: count }, (_, i) => this.colLetter(i));
  }

  private colLetter(index: number): string {
    let n = index;
    let s = '';
    do {
      s = String.fromCharCode(65 + (n % 26)) + s;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return s;
  }

  saveMappingsToStorage(): void {
    const mappings = this.sessionMappings();
    for (const [cat, mapping] of Object.entries(mappings)) {
      if (mapping) {
        const file = this.session.getFile(cat as FileCategory);
        this.mappingSvc.saveMapping(cat as FileCategory, {
          sheetName: file?.selectedSheet ?? mapping.sheetName,
          headerRowIndex: mapping.headerRowIndex,
          fields: mapping.fields,
        });
      }
    }
    this.snackBar.open('Mappings saved to browser storage', '', { duration: 3000 });
  }

  validateMappings(): string | null {
    const files = this.sessionFiles();
    const mappings = this.sessionMappings();

    const hasSalesOrCollections = files['sales'] || files['collections'];
    if (!hasSalesOrCollections && !files['stock'] && !files['aging']) {
      return 'Upload at least a Sales, Collections, Stock, or Aging file.';
    }

    if (!this.session.allHeadersApplied()) {
      return 'Apply a header row for each uploaded file before processing.';
    }

    for (const { config } of this.uploadedList()) {
      const mapping = mappings[config.category];
      if (!mapping) return `Map columns for ${config.label}.`;

      for (const field of config.fields) {
        if (field.required && !mapping.fields[field.key]) {
          return `${config.label}: map required field "${field.label}".`;
        }
      }
    }
    return null;
  }

  processData(): void {
    const error = this.validateMappings();
    if (error) {
      this.snackBar.open(error, 'Close', { duration: 5000 });
      return;
    }

    this.saveMappingsToStorage();

    const data = this.excel.buildAppData(this.sessionFiles(), this.sessionMappings());
    if (!data.sales.length && !data.stock.length && !data.aging.length) {
      this.snackBar.open('No rows produced after mapping. Check your column mappings.', 'Close', {
        duration: 5000,
      });
      return;
    }

    this.store.setData(data);
    const total = data.sales.length + data.stock.length + data.aging.length;

    if (data.processingSummary?.warnings.length) {
      this.snackBar.open(data.processingSummary.warnings[0], 'View Summary', {
        duration: 8000,
      }).onAction().subscribe(() => this.router.navigate(['/summary']));
    } else {
      this.snackBar
        .open(`Processed ${total} rows successfully`, 'View Summary', { duration: 5000 })
        .onAction()
        .subscribe(() => this.router.navigate(['/summary']));
    }
  }

  removeFile(category: FileCategory): void {
    this.session.removeFile(category);
  }

  downloadTemplate(): void {
    const link = document.createElement('a');
    link.href = '/sample-aqua-data.xlsx';
    link.download = 'sample-sb-biotech-data.xlsx';
    link.click();
  }

  getCategoryConfig(category: FileCategory) {
    return this.categories.find((c) => c.category === category);
  }

  getMappedColumn(category: FileCategory, fieldKey: string): string {
    return this.session.getMapping(category)?.fields[fieldKey] ?? '';
  }

  getSampleValue(category: FileCategory, column: string): string {
    const sheet = this.session.getActiveSheet(category);
    if (!sheet?.headerApplied) return '—';
    const val = sheet.rows[0]?.[column];
    return val == null || val === '' ? '—' : String(val);
  }

  getDataRowCount(category: FileCategory): number {
    return this.session.getActiveSheet(category)?.rows.length ?? 0;
  }

  getPaddedRawRow(category: FileCategory, row: string[]): string[] {
    const count = this.getRawColumnCount(category);
    const padded = [...row];
    while (padded.length < count) padded.push('');
    return padded;
  }

  getHeaderPreviewText(category: FileCategory): string {
    const sheet = this.session.getActiveSheet(category);
    if (!sheet) return '';
    const row = sheet.rawRows[sheet.headerRowIndex] ?? [];
    return row.filter((c) => c.trim()).slice(0, 6).join(' | ') || '(empty row)';
  }

  processedFileName(category: FileCategory): string {
    return this.store.data().sourceFiles[category] ?? '';
  }

  isCategoryProcessed(category: FileCategory): boolean {
    return !!this.processedFileName(category) && !this.sessionFiles()[category];
  }
}
