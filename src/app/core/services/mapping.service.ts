import { Injectable } from '@angular/core';
import { getCategoryConfig } from '../config/file-category.config';
import {
  ColumnMappingConfig,
  FileCategory,
  SavedMappings,
} from '../models/mapping.models';
import {
  buildColumnSignature,
  isSavedMappingCompatible,
  isVoucherTypeColumnHeader,
} from '../utils/mapping-stability.utils';
import {
  findQuarterTargetColumn,
  hasQuarterlyTargetColumns,
  resolveActiveTargetQuarter,
  TARGETS_SHEET_EMPLOYEE_COLUMN_INDEX,
  type CalendarQuarter,
} from '../utils/quarter.utils';
import {
  COLLECTION_SHEET_AMOUNT_COLUMN_INDEX,
  COLLECTION_SHEET_DATE_COLUMN_INDEX,
  COLLECTION_SHEET_EMPLOYEE_COLUMN_INDEX,
  COLLECTION_SHEET_PARTY_COLUMN_INDEX,
  COLLECTION_SHEET_TYPE_COLUMN_INDEX,
  SALE_SHEET_AMOUNT_COLUMN_INDEX,
  SALE_SHEET_EMPLOYEE_COLUMN_INDEX,
  SALE_SHEET_PARTY_COLUMN_INDEX,
  SALE_SHEET_TYPE_COLUMN_INDEX,
} from '../utils/sales-transaction.utils';

const STORAGE_KEY = 'aqua-column-mappings';

const SUGGEST_ALIASES: Record<string, string[]> = {
  date: ['date', 'transaction date', 'sale date', 'txn date', 'voucher date'],
  employeeCode: ['employee code', 'emp code', 'employee id', 'emp id', 'salesman code', 'salesman id'],
  employeeName: ['employee name', 'emp name', 'employee', 'sales person', 'salesperson', 'salesman'],
  dealerName: ['party name', 'party', 'dealer name', 'dealer', 'customer name', 'customer', 'client', 'particulars'],
  area: ['area', 'region', 'zone', 'territory', 'branch'],
  transactionType: [
    'voucher type',
    'transaction type',
    'txn type',
    'vch type',
    'entry type',
  ],
  sales: ['debit', 'dr', 'debit amount', 'credit', 'cr', 'credit amount', 'sale amount', 'sales amount', 'total sales', 'bill amount', 'sales'],
  collections: ['credit', 'cr', 'credit amount', 'collections', 'collection', 'collection amount', 'collected', 'receipts', 'receipt'],
  outstanding: ['outstanding', 'outstanding amount', 'balance', 'due', 'pending', 'closing balance'],
  product: ['product', 'product name', 'item', 'sku', 'material', 'item name'],
  openingStock: ['opening stock', 'opening', 'opening qty', 'opening quantity', 'op stock'],
  receivedStock: ['received stock', 'received', 'received qty', 'inward', 'purchase', 'receipt qty'],
  soldStock: ['sold stock', 'sold', 'sold qty', 'sales qty', 'outward', 'issue qty'],
  closingStock: ['closing stock', 'closing', 'closing qty', 'balance stock', 'cl stock'],
  invoiceNo: ['invoice no', 'invoice number', 'invoice #', 'inv no', 'bill no', 'voucher no'],
  invoiceDate: ['invoice date', 'bill date', 'inv date', 'voucher date'],
  amount: ['amount', 'invoice amount', 'bill amount', 'value', 'balance', 'outstanding'],
  daysOutstanding: ['days outstanding', 'days', 'aging days', 'age', 'overdue days', 'due days'],
  target: ['target', 'sales target', 'monthly target', 'target amount', 'tgt'],
};

@Injectable({ providedIn: 'root' })
export class MappingService {
  loadSaved(): SavedMappings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  saveMapping(category: FileCategory, config: ColumnMappingConfig, columns?: string[]): void {
    const all = this.loadSaved();
    all[category] = {
      ...config,
      columnSignature: columns?.length ? buildColumnSignature(columns) : config.columnSignature,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  }

  saveAll(mappings: SavedMappings): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mappings));
  }

  getMapping(category: FileCategory): ColumnMappingConfig | null {
    return this.loadSaved()[category] ?? null;
  }

  clearMapping(category: FileCategory): void {
    const all = this.loadSaved();
    delete all[category];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  }

  /** Restore a compatible saved mapping or generate a fresh suggestion. */
  resolveMapping(
    category: FileCategory,
    columns: string[],
    sheetName: string,
    headerRowIndex: number,
    workbookName?: string
  ): ColumnMappingConfig {
    const activeQuarter = this.resolveTargetQuarter(category, workbookName);
    const saved = this.getMapping(category);
    if (saved && isSavedMappingCompatible(saved, columns, sheetName, headerRowIndex)) {
      const fields: Record<string, string> = {};
      const config = getCategoryConfig(category);
      for (const field of config?.fields ?? []) {
        const savedCol = saved.fields[field.key];
        fields[field.key] = savedCol && columns.includes(savedCol) ? savedCol : '';
      }
      if (Object.values(fields).some(Boolean)) {
        const used = new Set(Object.values(fields).filter(Boolean));
        if (category === 'sales' && this.isSaleSheet(sheetName)) {
          this.applySaleSheetColumnPositions(fields, columns, used);
        } else if (category === 'collections' && this.isCollectionSheet(sheetName)) {
          this.applyCollectionSheetColumnPositions(fields, columns, used);
        } else if (category === 'targets') {
          this.applyTargetsSheetColumnPositions(fields, columns, used, activeQuarter);
        }
        return {
          sheetName,
          headerRowIndex,
          fields,
          columnSignature: buildColumnSignature(columns),
          targetQuarter: activeQuarter ?? undefined,
        };
      }
    } else if (saved) {
      this.clearMapping(category);
    }

    return this.suggestMapping(category, columns, sheetName, headerRowIndex, workbookName);
  }

  suggestMapping(
    category: FileCategory,
    columns: string[],
    sheetName: string,
    headerRowIndex = 0,
    workbookName?: string
  ): ColumnMappingConfig {
    const activeQuarter = this.resolveTargetQuarter(category, workbookName);
    const fields: Record<string, string> = {};
    const config = getCategoryConfig(category);
    const used = new Set<string>();

    for (const field of config?.fields ?? []) {
      if (category === 'sales' && field.key === 'collections' && this.isSaleSheet(sheetName)) {
        fields[field.key] = '';
        continue;
      }

      if (category === 'targets' && field.key === 'target' && hasQuarterlyTargetColumns(columns)) {
        fields[field.key] = '';
        continue;
      }

      const match = this.findBestColumn(field.key, columns, used);
      if (match) {
        fields[field.key] = match;
        used.add(match);
      } else {
        fields[field.key] = '';
      }
    }

    if (category === 'sales' && this.isSaleSheet(sheetName)) {
      this.applySaleSheetColumnPositions(fields, columns, used);
    } else if (category === 'collections' && this.isCollectionSheet(sheetName)) {
      this.applyCollectionSheetColumnPositions(fields, columns, used);
    } else if (category === 'targets') {
      this.applyTargetsSheetColumnPositions(fields, columns, used, activeQuarter);
    }

    return {
      sheetName,
      headerRowIndex,
      fields,
      columnSignature: buildColumnSignature(columns),
      targetQuarter: activeQuarter ?? undefined,
    };
  }

  private isSaleSheet(sheetName: string): boolean {
    const norm = sheetName.toLowerCase().replace(/[\s_\-]/g, '');
    return norm === 'sale' || norm === 'sales' || norm.includes('salesregister');
  }

  private isCollectionSheet(sheetName: string): boolean {
    const norm = sheetName.toLowerCase().replace(/[\s_\-]/g, '');
    return (
      norm === 'collection' ||
      norm === 'collections' ||
      norm.includes('collectionregister') ||
      norm === 'receipt' ||
      norm === 'receipts' ||
      norm === 'recovery'
    );
  }

  private applySaleSheetColumnPositions(
    fields: Record<string, string>,
    columns: string[],
    used: Set<string>
  ): void {
    const partyCol = columns[SALE_SHEET_PARTY_COLUMN_INDEX];
    if (!fields['dealerName'] && partyCol && !used.has(partyCol)) {
      fields['dealerName'] = partyCol;
      used.add(partyCol);
    }

    const empCol = columns[SALE_SHEET_EMPLOYEE_COLUMN_INDEX];
    if (!fields['employeeCode'] && empCol && !used.has(empCol)) {
      fields['employeeCode'] = empCol;
      used.add(empCol);
    }

    const typeCol = columns[SALE_SHEET_TYPE_COLUMN_INDEX];
    if (!fields['transactionType'] && typeCol && !used.has(typeCol)) {
      fields['transactionType'] = typeCol;
      used.add(typeCol);
    }

    const amountCol = columns[SALE_SHEET_AMOUNT_COLUMN_INDEX];
    if (!fields['sales'] && amountCol && !used.has(amountCol)) {
      fields['sales'] = amountCol;
      used.add(amountCol);
    }
  }

  /** Tally COLLECTION export: A=Date, B=Party, C=Employee, D=Vch Type, G=Credit amount. */
  private applyCollectionSheetColumnPositions(
    fields: Record<string, string>,
    columns: string[],
    used: Set<string>
  ): void {
    const dateCol = columns[COLLECTION_SHEET_DATE_COLUMN_INDEX];
    if (!fields['date'] && dateCol && !used.has(dateCol)) {
      fields['date'] = dateCol;
      used.add(dateCol);
    }

    const partyCol = columns[COLLECTION_SHEET_PARTY_COLUMN_INDEX];
    if (!fields['dealerName'] && partyCol && !used.has(partyCol)) {
      fields['dealerName'] = partyCol;
      used.add(partyCol);
    }

    const empCol = columns[COLLECTION_SHEET_EMPLOYEE_COLUMN_INDEX];
    if (!fields['employeeCode'] && empCol && !used.has(empCol)) {
      fields['employeeCode'] = empCol;
      used.add(empCol);
    }

    const typeCol = columns[COLLECTION_SHEET_TYPE_COLUMN_INDEX];
    if (!fields['transactionType'] && typeCol && !used.has(typeCol)) {
      fields['transactionType'] = typeCol;
      used.add(typeCol);
    }

    const amountCol = columns[COLLECTION_SHEET_AMOUNT_COLUMN_INDEX];
    if (!fields['collections'] && amountCol && !used.has(amountCol)) {
      fields['collections'] = amountCol;
      used.add(amountCol);
    }
  }

  private resolveTargetQuarter(
    category: FileCategory,
    workbookName?: string
  ): CalendarQuarter | null {
    if (category !== 'targets') return null;
    return resolveActiveTargetQuarter({ workbookName });
  }

  /** Tally TARGETS export: col0 = Employee, Q1–Q4 map to active review quarter. */
  private applyTargetsSheetColumnPositions(
    fields: Record<string, string>,
    columns: string[],
    used: Set<string>,
    activeQuarter: CalendarQuarter | null
  ): void {
    const empCol = columns[TARGETS_SHEET_EMPLOYEE_COLUMN_INDEX];
    if (empCol) {
      if (!fields['employeeCode'] && !used.has(empCol)) {
        fields['employeeCode'] = empCol;
        used.add(empCol);
      }
      if (!fields['employeeName'] && !used.has(empCol)) {
        fields['employeeName'] = empCol;
      }
    }

    if (!hasQuarterlyTargetColumns(columns)) return;
    if (!activeQuarter) return;

    const qCol = findQuarterTargetColumn(columns, activeQuarter);
    if (qCol) {
      fields['target'] = qCol;
      used.add(qCol);
    }
  }

  private findBestColumn(
    fieldKey: string,
    columns: string[],
    used: Set<string>
  ): string | null {
    const aliases = SUGGEST_ALIASES[fieldKey] ?? [fieldKey];
    const normalized = columns.map((c) => ({
      original: c,
      norm: c.trim().toLowerCase(),
    }));

    for (const alias of aliases) {
      const hit = normalized.find(
        (c) =>
          c.norm === alias &&
          !used.has(c.original) &&
          !this.shouldSkipColumn(fieldKey, c.original, columns)
      );
      if (hit) return hit.original;
    }

    for (const alias of aliases) {
      const hit = normalized.find(
        (c) =>
          c.norm.includes(alias) &&
          !used.has(c.original) &&
          !this.shouldSkipColumn(fieldKey, c.original, columns)
      );
      if (hit) return hit.original;
    }

    const keyNorm = fieldKey.replace(/([A-Z])/g, ' $1').trim().toLowerCase();
    const hit = normalized.find(
      (c) =>
        (c.norm.includes(keyNorm) || keyNorm.includes(c.norm)) &&
        !used.has(c.original) &&
        !this.shouldSkipColumn(fieldKey, c.original, columns)
    );
    return hit?.original ?? null;
  }

  private shouldSkipColumn(
    fieldKey: string,
    columnName: string,
    columns: string[]
  ): boolean {
    if (fieldKey !== 'sales') return false;
    if (!isVoucherTypeColumnHeader(columnName)) return false;
    const hasLedgerAmount = columns.some((c) => {
      const n = c.trim().toLowerCase();
      return n === 'debit' || n === 'credit' || n === 'dr' || n === 'cr';
    });
    return hasLedgerAmount;
  }
}
