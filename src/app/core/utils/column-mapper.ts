const ALIASES: Record<string, string[]> = {
  date: ['date', 'transaction date', 'sale date', 'txn date'],
  employeeCode: ['employee code', 'emp code', 'employee id', 'emp id', 'code'],
  employeeName: ['employee name', 'emp name', 'employee', 'sales person', 'salesperson'],
  dealerName: ['dealer name', 'dealer', 'customer name', 'customer', 'party name', 'party', 'ledger', 'account name'],
  voucherNo: ['voucher no', 'voucher number', 'voucher #', 'vch no'],
  dueDate: ['due date', 'due'],
  agingBucket: ['aging bucket', 'bucket', 'age bucket', 'slab'],
  partyName: ['party name', 'party'],
  balance: ['balance', 'closing balance', 'outstanding balance'],
  area: ['area', 'region', 'zone', 'territory'],
  sales: ['sales', 'sale amount', 'sales amount', 'total sales', 'amount'],
  collections: ['collections', 'collection', 'collection amount', 'collected', 'receipts'],
  outstanding: ['outstanding', 'outstanding amount', 'balance', 'due', 'pending'],
  target: ['target', 'sales target', 'monthly target'],
  product: ['product', 'product name', 'item', 'sku'],
  openingStock: ['opening stock', 'opening', 'opening qty', 'opening quantity'],
  receivedStock: ['received stock', 'received', 'received qty', 'inward', 'purchase'],
  soldStock: ['sold stock', 'sold', 'sold qty', 'sales qty', 'outward'],
  closingStock: ['closing stock', 'closing', 'closing qty', 'balance stock'],
  invoiceNo: ['invoice no', 'invoice number', 'invoice #', 'inv no', 'bill no'],
  invoiceDate: ['invoice date', 'bill date', 'inv date'],
  amount: ['amount', 'invoice amount', 'bill amount', 'value'],
  daysOutstanding: ['days outstanding', 'days', 'aging days', 'age', 'overdue days'],
};

export function normalizeHeader(header: string): string {
  const key = header.trim().toLowerCase();
  for (const [canonical, aliases] of Object.entries(ALIASES)) {
    if (aliases.includes(key) || canonical === key.replace(/\s+/g, '')) {
      return canonical;
    }
  }
  return key.replace(/\s+/g, '');
}

export function mapRow<T extends Record<string, unknown>>(
  raw: Record<string, unknown>,
  numericFields: string[]
): T {
  const mapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    const field = normalizeHeader(key);
    if (numericFields.includes(field)) {
      mapped[field] = parseNumber(value);
    } else {
      mapped[field] = value == null ? '' : String(value).trim();
    }
  }
  return mapped as T;
}

export function parseNumber(value: unknown): number {
  if (typeof value === 'number') {
    return isNaN(value) ? 0 : value;
  }
  if (typeof value === 'string') {
    let s = value.trim();
    if (!s || s === '-' || s === '—') return 0;

    let negative = false;
    if (s.startsWith('(') && s.endsWith(')')) {
      negative = true;
      s = s.slice(1, -1).trim();
    }
    if (s.startsWith('-')) {
      negative = true;
      s = s.slice(1).trim();
    }

    s = s.replace(/\s*(dr|cr)\.?$/gi, '').replace(/[,₹$\s]/g, '').trim();

    const num = parseFloat(s);
    if (isNaN(num)) return 0;
    return negative ? -num : num;
  }
  return 0;
}

/** Parse ledger debit/credit amounts — always returns a non-negative magnitude. */
export function parseAmount(value: unknown): number {
  return Math.abs(parseNumber(value));
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
