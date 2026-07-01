import { Injectable, inject } from '@angular/core';
import { REQUIRED_WORKBOOK_CATEGORIES } from '../config/sheet-detection.config';
import { FileCategory, RawSheet } from '../models/mapping.models';
import { ExcelService } from './excel.service';
import { SheetDetectionService } from './sheet-detection.service';

export interface WorkbookWorkflowInspection {
  sheets: RawSheet[];
  isQuarterlyWorkbook: boolean;
  isAgingWorkbook: boolean;
}

/**
 * Classifies workbooks before workflow-specific validation runs.
 * Used only on upload pages to block wrong workbook types — not for auto-routing.
 */
@Injectable({ providedIn: 'root' })
export class WorkbookWorkflowGuardService {
  private readonly excel = inject(ExcelService);
  private readonly sheetDetection = inject(SheetDetectionService);

  async inspectFile(file: File): Promise<WorkbookWorkflowInspection> {
    const sheets = await this.excel.parseRawFile(file);
    return {
      sheets,
      isQuarterlyWorkbook: this.looksLikeQuarterlyWorkbook(sheets),
      isAgingWorkbook: this.looksLikeAgingWorkbook(sheets, file.name),
    };
  }

  looksLikeQuarterlyWorkbook(sheets: RawSheet[]): boolean {
    const { matches } = this.sheetDetection.detectSheets(sheets);
    const categories = new Set(matches.map((m) => m.category));
    return REQUIRED_WORKBOOK_CATEGORIES.every((c) => categories.has(c));
  }

  looksLikeAgingWorkbook(sheets: RawSheet[], fileName = ''): boolean {
    if (this.looksLikeQuarterlyWorkbook(sheets)) {
      return false;
    }

    if (this.excel.findAgingParseTarget(sheets)) {
      return true;
    }

    const { matches } = this.sheetDetection.detectSheets(sheets);
    if (matches.some((m) => m.category === 'aging')) {
      return true;
    }

    const norm = fileName.toLowerCase().replace(/[^a-z0-9]/g, '');
    return /aging|ageing|receivable|outstanding|ageanalysis/.test(norm);
  }

  isWrongForQuarterlyUpload(inspection: WorkbookWorkflowInspection): boolean {
    return inspection.isAgingWorkbook && !inspection.isQuarterlyWorkbook;
  }

  isWrongForAgingUpload(inspection: WorkbookWorkflowInspection): boolean {
    return inspection.isQuarterlyWorkbook;
  }
}
