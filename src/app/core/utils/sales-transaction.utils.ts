/** SB BIOTECH quarterly SALE sheet — positional column fallbacks when headers are blank. */
export const SALE_SHEET_PARTY_COLUMN_INDEX = 1;
export const SALE_SHEET_EMPLOYEE_COLUMN_INDEX = 2;
export const SALE_SHEET_TYPE_COLUMN_INDEX = 3;
/** Column F — Credit Note amounts (Debit ledger column). */
export const SALE_SHEET_DEBIT_COLUMN_INDEX = 5;
/** Column G — Sales voucher amounts (Credit ledger column). */
export const SALE_SHEET_AMOUNT_COLUMN_INDEX = 6;

/** COLLECTION sheet uses the same column layout as SALE (Tally export). */
export const COLLECTION_SHEET_DATE_COLUMN_INDEX = 0;
export const COLLECTION_SHEET_PARTY_COLUMN_INDEX = 1;
export const COLLECTION_SHEET_EMPLOYEE_COLUMN_INDEX = 2;
export const COLLECTION_SHEET_TYPE_COLUMN_INDEX = 3;
export const COLLECTION_SHEET_AMOUNT_COLUMN_INDEX = 6;

const SALES_TYPE_TOKENS = new Set(['sales', 'sale']);

const CREDIT_NOTE_TYPE_TOKENS = new Set([
  'creditnote',
  'creditnotes',
  'credit note',
  'credit notes',
  'crnote',
  'salesreturn',
  'sales return',
  'return',
  'debitnote',
  'debit note',
]);

export function normalizeTransactionType(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function normalizeTransactionTypeKey(value: unknown): string {
  return normalizeTransactionType(value).replace(/[^a-z0-9]/g, '');
}

export function isSalesTransactionType(value: unknown): boolean {
  const key = normalizeTransactionTypeKey(value);
  if (!key) return false;
  return SALES_TYPE_TOKENS.has(key);
}

export function isCreditNoteTransactionType(value: unknown): boolean {
  const key = normalizeTransactionTypeKey(value);
  if (!key) return false;
  if (CREDIT_NOTE_TYPE_TOKENS.has(key)) return true;
  return key.includes('creditnote') || key.startsWith('creditnote');
}

/** True when the sheet uses voucher-type discrimination (column D populated on data rows). */
export function sheetUsesTransactionTypes(types: string[]): boolean {
  return types.some((t) => isSalesTransactionType(t) || isCreditNoteTransactionType(t));
}

/**
 * Net sales contribution for one SALE sheet row (feeds Total Sales KPI).
 *
 * When voucher types are present:
 * - Sales → +amount (Column G / Credit)
 * - Credit Note → −amount (Column F / Debit)
 * - Other → 0
 *
 * Legacy sheets without voucher types pass through the mapped amount unchanged.
 */
export function salesAmountForRow(
  transactionType: string,
  amount: number,
  usesTransactionTypes: boolean
): number {
  if (!usesTransactionTypes) return amount;
  if (isCreditNoteTransactionType(transactionType)) return -amount;
  if (isSalesTransactionType(transactionType)) return amount;
  return 0;
}

/** Gross sales from a Sales voucher row (non-negative). */
export function grossSalesAmountForRow(
  transactionType: string,
  amount: number,
  usesTransactionTypes: boolean
): number {
  if (!usesTransactionTypes) return amount;
  if (isSalesTransactionType(transactionType)) return amount;
  return 0;
}

/** Credit note value to subtract from gross (non-negative magnitude). */
export function creditNoteAmountForRow(
  transactionType: string,
  amount: number,
  usesTransactionTypes: boolean
): number {
  if (!usesTransactionTypes) return 0;
  if (isCreditNoteTransactionType(transactionType)) return amount;
  return 0;
}

export function cellValueAtIndex(
  row: Record<string, unknown>,
  columns: string[],
  index: number
): unknown {
  const col = columns[index];
  if (!col) return '';
  const direct = row[col];
  if (direct !== undefined && direct !== '') return direct;
  return '';
}
