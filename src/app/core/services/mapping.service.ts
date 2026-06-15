import { Injectable } from '@angular/core';
import { getCategoryConfig } from '../config/file-category.config';
import {
  ColumnMappingConfig,
  FileCategory,
  SavedMappings,
} from '../models/mapping.models';

const STORAGE_KEY = 'aqua-column-mappings';

const SUGGEST_ALIASES: Record<string, string[]> = {
  date: ['date', 'transaction date', 'sale date', 'txn date', 'voucher date'],
  employeeCode: ['employee code', 'emp code', 'employee id', 'emp id', 'salesman code', 'salesman id'],
  employeeName: ['employee name', 'emp name', 'employee', 'sales person', 'salesperson', 'salesman'],
  dealerName: ['party name', 'party', 'dealer name', 'dealer', 'customer name', 'customer', 'client'],
  area: ['area', 'region', 'zone', 'territory', 'branch'],
  sales: ['debit', 'dr', 'debit amount', 'sales', 'sale amount', 'sales amount', 'total sales', 'bill amount'],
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

  saveMapping(category: FileCategory, config: ColumnMappingConfig): void {
    const all = this.loadSaved();
    all[category] = config;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  }

  saveAll(mappings: SavedMappings): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mappings));
  }

  getMapping(category: FileCategory): ColumnMappingConfig | null {
    return this.loadSaved()[category] ?? null;
  }

  suggestMapping(
    category: FileCategory,
    columns: string[],
    sheetName: string,
    headerRowIndex = 0
  ): ColumnMappingConfig {
    const saved = this.getMapping(category);
    if (saved && saved.sheetName === sheetName) {
      const fields: Record<string, string> = {};
      const config = getCategoryConfig(category);
      for (const field of config?.fields ?? []) {
        const savedCol = saved.fields[field.key];
        fields[field.key] = savedCol && columns.includes(savedCol) ? savedCol : '';
      }
      if (Object.values(fields).some(Boolean)) {
        return { sheetName, headerRowIndex: saved.headerRowIndex ?? headerRowIndex, fields };
      }
    }

    const fields: Record<string, string> = {};
    const config = getCategoryConfig(category);
    const used = new Set<string>();

    for (const field of config?.fields ?? []) {
      const match = this.findBestColumn(field.key, columns, used);
      if (match) {
        fields[field.key] = match;
        used.add(match);
      } else {
        fields[field.key] = '';
      }
    }

    return { sheetName, headerRowIndex, fields };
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
      const hit = normalized.find((c) => c.norm === alias && !used.has(c.original));
      if (hit) return hit.original;
    }

    for (const alias of aliases) {
      const hit = normalized.find(
        (c) => c.norm.includes(alias) && !used.has(c.original)
      );
      if (hit) return hit.original;
    }

    const keyNorm = fieldKey.replace(/([A-Z])/g, ' $1').trim().toLowerCase();
    const hit = normalized.find(
      (c) => (c.norm.includes(keyNorm) || keyNorm.includes(c.norm)) && !used.has(c.original)
    );
    return hit?.original ?? null;
  }
}
