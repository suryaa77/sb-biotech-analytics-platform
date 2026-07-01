import { ColumnMappingConfig } from '../models/mapping.models';
import { normalizeHeaderCell } from './header-detection.utils';

/** Known stable template header labels (normalized). */
const STABLE_HEADER_LABELS = new Set([
  'date',
  'voucher date',
  'transaction date',
  'txn date',
  'vch type',
  'voucher type',
  'transaction type',
  'vch no',
  'voucher no',
  'debit',
  'credit',
  'amount',
  'dr',
  'cr',
  'party',
  'party name',
  'particulars',
  'dealer',
  'dealer name',
  'customer',
  'customer name',
  'employee',
  'employee code',
  'employee name',
  'salesman',
  'emp code',
  'target',
  'sales target',
  'target amount',
  'q1',
  'q2',
  'q3',
  'q4',
  'collection',
  'collections',
  'receipt',
  'sales',
  'sale',
  'sales amount',
  'product',
  'opening stock',
  'closing stock',
  'invoice no',
  'invoice date',
  'days outstanding',
  'area',
  'region',
]);

const VOUCHER_TYPE_COLUMN_NAMES = new Set([
  'sales',
  'sale',
  'credit note',
  'credit notes',
  'receipt',
  'payment',
  'journal',
]);

/** Column names generated for blank headers — stable positional labels. */
const COLUMN_PLACEHOLDER = /^column \d+$/i;

/**
 * True when a column name is a fixed template label, not a data value
 * (dealer name, amount, voucher number, date) wrongly promoted to a header.
 */
export function isStableColumnName(name: string): boolean {
  const norm = normalizeHeaderCell(name);
  if (!norm) return false;
  if (COLUMN_PLACEHOLDER.test(norm)) return true;
  if (STABLE_HEADER_LABELS.has(norm)) return true;

  if (isDynamicDataColumnName(norm)) return false;

  return norm.length <= 40 && !norm.includes(',');
}

function isDynamicDataColumnName(norm: string): boolean {
  const compact = norm.replace(/,/g, '');
  if (/^\d+([.,]\d+)?$/.test(compact)) return true;
  if (/^\d{1,2}-[a-z]{3}-\d{2,4}$/.test(norm)) return true;
  if (/^\d{4}-\d{2}-\d{2}/.test(norm)) return true;
  if (norm.length > 40) return true;
  if (norm.includes(',') && norm.length > 12) return true;
  if (/[a-z]+\/\d+/.test(norm)) return true;
  if (/\b(aqua|agencies|feeds|traders)\b/.test(norm) && norm.length > 18) return true;
  return false;
}

/** Fingerprint of normalized column names for compatibility checks. */
export function buildColumnSignature(columns: string[]): string {
  return columns.map((c) => normalizeHeaderCell(c) || `__col${columns.indexOf(c)}`).join('\u001f');
}

export function isSavedMappingCompatible(
  saved: ColumnMappingConfig,
  columns: string[],
  sheetName: string,
  headerRowIndex: number
): boolean {
  if (saved.sheetName !== sheetName) return false;
  if (saved.headerRowIndex !== headerRowIndex) return false;

  const signature = buildColumnSignature(columns);
  if (saved.columnSignature && saved.columnSignature !== signature) return false;

  const mappedCols = Object.values(saved.fields).filter(Boolean);
  if (!mappedCols.length) return false;

  for (const col of mappedCols) {
    if (!columns.includes(col)) return false;
    if (!isStableColumnName(col)) return false;
  }

  return true;
}

/** Sales amount field must not bind to voucher-type column headers. */
export function isVoucherTypeColumnHeader(columnName: string): boolean {
  return VOUCHER_TYPE_COLUMN_NAMES.has(normalizeHeaderCell(columnName));
}
