import { Injectable, inject, signal } from '@angular/core';
import { RawSheet } from '../models/mapping.models';
import { AgingRow } from '../models/data.models';
import { AgingReviewService } from './aging-review.service';
import { DataStoreService } from './data-store.service';
import { ExcelService } from './excel.service';

export interface AgingUploadResult {
  success: boolean;
  message: string;
  invoiceCount?: number;
}

@Injectable({ providedIn: 'root' })
export class AgingUploadService {
  private readonly excel = inject(ExcelService);
  private readonly store = inject(DataStoreService);
  private readonly review = inject(AgingReviewService);

  readonly loading = signal(false);

  /**
   * Validate structure, parse invoices, and persist for review.
   * Used only from the Aging upload page — never calls quarterly services.
   */
  async processUpload(file: File): Promise<AgingUploadResult> {
    this.loading.set(true);
    try {
      const fileCheck = this.excel.validateFile(file);
      if (!fileCheck.valid) {
        return { success: false, message: fileCheck.message };
      }

      let sheets: RawSheet[];
      try {
        sheets = await this.excel.parseRawFile(file);
      } catch {
        return { success: false, message: 'Could not read the Excel file. Please try exporting again from Tally.' };
      }

      if (!sheets.length) {
        return { success: false, message: 'Workbook contains no worksheets.' };
      }

      const target = this.excel.findAgingParseTarget(sheets);
      if (!target) {
        return {
          success: false,
          message:
            'Invalid aging structure. Expected columns such as Dealer/Party, Invoice, and Outstanding amount.',
        };
      }

      const applied = this.excel.applyHeaderToSheet({
        ...target.sheet,
        headerRowIndex: target.headerRowIndex,
      });
      const columnErrors = this.excel.validateAgingColumns(applied.columns);
      if (columnErrors.length) {
        return { success: false, message: columnErrors.join(' ') };
      }

      const rows = this.excel.parseAgingFromRawSheet(target.sheet, target.headerRowIndex);
      if (!rows.length) {
        return {
          success: false,
          message: 'No invoice rows found. Check that the export contains outstanding receivables.',
        };
      }

      const data = this.store.data();
      this.store.setData({
        ...data,
        aging: rows,
        fileName: file.name,
        uploadedAt: new Date(),
      });

      await this.review.initializeFromImport(rows, file.name);
      return {
        success: true,
        message: `${rows.length} invoices imported from "${target.sheet.name}".`,
        invoiceCount: rows.length,
      };
    } finally {
      this.loading.set(false);
    }
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}
