import { Injectable } from '@angular/core';
import { getCategoryConfig } from '../config/file-category.config';
import {
  OPTIONAL_WORKBOOK_CATEGORIES,
  REQUIRED_WORKBOOK_CATEGORIES,
} from '../config/sheet-detection.config';
import {
  ColumnMappingConfig,
  FileCategory,
  RawSheet,
} from '../models/mapping.models';
import { DuplicateStrategy, SheetRowStats } from '../models/workbook.models';
import { parseAmount } from '../utils/column-mapper';

@Injectable({ providedIn: 'root' })
export class WorkbookValidationService {
  isMappingComplete(category: FileCategory, mapping: ColumnMappingConfig | undefined): boolean {
    if (!mapping) return false;
    const config = getCategoryConfig(category);
    if (!config) return false;
    return config.fields
      .filter((f) => f.required)
      .every((f) => !!mapping.fields[f.key]?.trim());
  }

  analyzeSheetRows(
    category: FileCategory,
    sheet: RawSheet,
    mapping: ColumnMappingConfig
  ): Omit<SheetRowStats, 'category' | 'sheetName' | 'label' | 'mappingComplete'> {
    const dataRowStart = sheet.headerRowIndex + 1;
    const rawDataRows = sheet.rawRows.slice(dataRowStart);
    const rowsDetected = rawDataRows.length;

    let emptyRows = 0;
    for (const row of rawDataRows) {
      if (!row.some((cell) => String(cell).trim())) emptyRows++;
    }

    const rowsImported = sheet.rows.length;
    const rowsSkipped = Math.max(0, rowsDetected - emptyRows - rowsImported);

    let invalidRows = 0;
    const keys = new Map<string, number>();
    let duplicateRows = 0;

    for (const row of sheet.rows) {
      if (!this.isValidBusinessRow(category, row, mapping)) invalidRows++;

      const key = this.buildDuplicateKey(category, row, mapping);
      if (key) {
        const count = (keys.get(key) ?? 0) + 1;
        keys.set(key, count);
        if (count > 1) duplicateRows++;
      }
    }

    return { rowsDetected, rowsImported, rowsSkipped, duplicateRows, invalidRows, emptyRows };
  }

  buildSheetRowStats(
    category: FileCategory,
    sheet: RawSheet,
    mapping: ColumnMappingConfig | undefined
  ): SheetRowStats {
    const label = getCategoryConfig(category)?.label ?? category;
    const mappingComplete = this.isMappingComplete(category, mapping);

    if (!mapping || !sheet.headerApplied) {
      return {
        category,
        sheetName: sheet.name,
        label,
        rowsDetected: Math.max(0, sheet.rawRows.length - sheet.headerRowIndex - 1),
        rowsImported: 0,
        rowsSkipped: 0,
        duplicateRows: 0,
        invalidRows: 0,
        emptyRows: 0,
        mappingComplete: false,
      };
    }

    const stats = this.analyzeSheetRows(category, sheet, mapping);
    return {
      category,
      sheetName: sheet.name,
      label,
      mappingComplete,
      ...stats,
    };
  }

  filterDuplicates(
    rows: Record<string, unknown>[],
    category: FileCategory,
    mapping: ColumnMappingConfig,
    strategy: DuplicateStrategy
  ): Record<string, unknown>[] {
    if (strategy === 'import-all') return rows;

    const seen = new Set<string>();
    const result: Record<string, unknown>[] = [];

    for (const row of rows) {
      const key = this.buildDuplicateKey(category, row, mapping);
      if (!key) {
        result.push(row);
        continue;
      }

      if (seen.has(key)) {
        if (strategy === 'skip-duplicate') continue;
        if (strategy === 'keep-first') continue;
      } else {
        seen.add(key);
        result.push(row);
      }
    }

    return result;
  }

  getMissingCategories(detected: FileCategory[]): {
    missingRequired: FileCategory[];
    missingOptional: FileCategory[];
  } {
    const set = new Set(detected);
    return {
      missingRequired: REQUIRED_WORKBOOK_CATEGORIES.filter((c) => !set.has(c)),
      missingOptional: OPTIONAL_WORKBOOK_CATEGORIES.filter((c) => !set.has(c)),
    };
  }

  private isValidBusinessRow(
    category: FileCategory,
    row: Record<string, unknown>,
    mapping: ColumnMappingConfig
  ): boolean {
    const config = getCategoryConfig(category);
    if (!config) return true;

    for (const field of config.fields) {
      const col = mapping.fields[field.key];
      if (!col) {
        if (field.required) return false;
        continue;
      }

      const raw = row[col];
      const value = raw == null ? '' : String(raw).trim();

      if (field.required && !value) return false;

      if (field.type === 'number' && value) {
        const num = parseAmount(value);
        if (isNaN(num)) return false;
      }

      if (field.type === 'date' && value) {
        const parsed = new Date(value);
        if (isNaN(parsed.getTime())) return false;
      }
    }

    if (category === 'sales' || category === 'collections') {
      const dealerCol = mapping.fields['dealerName'];
      const dealer = dealerCol ? String(row[dealerCol] ?? '').trim() : '';
      if (!dealer) return false;
    }

    return true;
  }

  private buildDuplicateKey(
    category: FileCategory,
    row: Record<string, unknown>,
    mapping: ColumnMappingConfig
  ): string {
    const parts: string[] = [category];

    const dateCol = mapping.fields['date'];
    const dealerCol = mapping.fields['dealerName'];
    const empCol = mapping.fields['employeeCode'] || mapping.fields['employeeName'];
    const voucherCol = mapping.fields['invoiceNo'];
    const amountField =
      category === 'collections'
        ? 'collections'
        : category === 'sales'
          ? 'sales'
          : category === 'aging'
            ? 'amount'
            : category === 'targets'
              ? 'target'
              : 'product';

    const amountCol = mapping.fields[amountField];

    if (dateCol) parts.push(String(row[dateCol] ?? '').trim());
    if (dealerCol) parts.push(String(row[dealerCol] ?? '').trim().toLowerCase());
    if (empCol) parts.push(String(row[empCol] ?? '').trim().toLowerCase());
    if (voucherCol) parts.push(String(row[voucherCol] ?? '').trim());
    if (amountCol) {
      const amt = parseAmount(String(row[amountCol] ?? ''));
      parts.push(String(amt));
    } else if (category === 'stock') {
      const productCol = mapping.fields['product'];
      if (productCol) parts.push(String(row[productCol] ?? '').trim().toLowerCase());
    }

    if (parts.length <= 1) return '';
    return parts.join('|');
  }

  collectInvalidRowWarnings(stats: SheetRowStats[]): string[] {
    const warnings: string[] = [];
    for (const s of stats) {
      if (s.invalidRows > 0) {
        warnings.push(`${s.label}: ${s.invalidRows} row(s) have missing or invalid data`);
      }
      if (s.duplicateRows > 0) {
        warnings.push(`${s.label}: ${s.duplicateRows} possible duplicate row(s) detected`);
      }
      if (s.emptyRows > 0) {
        warnings.push(`${s.label}: ${s.emptyRows} empty row(s) skipped`);
      }
      if (!s.mappingComplete) {
        warnings.push(`${s.label}: column mapping incomplete — manual mapping required`);
      }
    }
    return warnings;
  }
}
