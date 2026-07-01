/**
 * Deterministic Excel header-row detection.
 * Priority 1: business header tokens (multi-category).
 * Priority 2: reject transaction data rows.
 * Priority 3: legacy text-density heuristic.
 */

export type HeaderTokenCategory =
  | 'date'
  | 'voucher'
  | 'amount'
  | 'party'
  | 'employee'
  | 'target'
  | 'collection';

/** Normalized tokens → category (longer phrases should be matched first in scan). */
const HEADER_TOKEN_RULES: { category: HeaderTokenCategory; tokens: string[] }[] = [
  {
    category: 'date',
    tokens: ['voucher date', 'transaction date', 'txn date', 'invoice date', 'bill date', 'date'],
  },
  {
    category: 'voucher',
    tokens: ['voucher type', 'vch type', 'transaction type', 'txn type', 'entry type', 'vch no', 'voucher no'],
  },
  {
    category: 'amount',
    tokens: ['debit amount', 'credit amount', 'debit', 'credit', 'amount', 'dr', 'cr'],
  },
  {
    category: 'party',
    tokens: ['party name', 'particulars', 'dealer name', 'customer name', 'party', 'dealer', 'customer', 'client'],
  },
  {
    category: 'employee',
    tokens: ['employee code', 'employee name', 'salesman', 'sales person', 'emp code', 'emp name', 'employee'],
  },
  {
    category: 'target',
    tokens: ['sales target', 'target amount', 'target', 'q1', 'q2', 'q3', 'q4'],
  },
  {
    category: 'collection',
    tokens: ['collection', 'collections', 'receipt', 'receipts', 'recovery'],
  },
];

const VOUCHER_TYPE_DATA_VALUES = new Set([
  'sales',
  'sale',
  'credit note',
  'credit notes',
  'receipt',
  'payment',
  'journal',
  'sales return',
]);

const SCAN_LIMIT = 45;

export function normalizeHeaderCell(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function looksNumericCell(value: string): boolean {
  const cleaned = value.replace(/[,₹$\s]/g, '');
  return cleaned !== '' && !Number.isNaN(Number(cleaned));
}

/** Categories matched by header labels in a single row. */
export function matchHeaderTokenCategories(row: string[]): Set<HeaderTokenCategory> {
  const categories = new Set<HeaderTokenCategory>();
  const cells = row.map((c) => normalizeHeaderCell(c)).filter(Boolean);

  for (const cell of cells) {
    for (const rule of HEADER_TOKEN_RULES) {
      const tokens = [...rule.tokens].sort((a, b) => b.length - a.length);
      const matched = tokens.some((token) => {
        if (cell === token) return true;
        if (token.length >= 6 && cell.includes(token)) return true;
        return false;
      });
      if (matched) {
        categories.add(rule.category);
        break;
      }
    }
  }

  return categories;
}

function cellAt(row: string[], index: number): string {
  return String(row[index] ?? '').trim();
}

/** True when the row looks like a transaction line, not a column header. */
export function isLikelyTransactionDataRow(row: string[]): boolean {
  const colA = cellAt(row, 0);
  const colB = cellAt(row, 1);
  const colD = cellAt(row, 3);
  const colG = cellAt(row, 6);

  if (colA && isDateLikeValue(colA)) return true;

  const colDNorm = normalizeHeaderCell(colD);
  if (colDNorm && VOUCHER_TYPE_DATA_VALUES.has(colDNorm)) return true;

  if (colG && looksNumericCell(colG)) return true;

  if (colB && looksLikeDealerName(colB)) return true;

  return false;
}

function isDateLikeValue(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return true;
  if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(v)) return true;
  if (/^\d{1,2}-[A-Za-z]{3}-\d{2,4}$/.test(v)) return true;
  if (/^\d{1,2}-[A-Za-z]{3}-\d{2,4}T/.test(v)) return true;
  return false;
}

function looksLikeDealerName(value: string): boolean {
  const v = value.trim();
  if (v.length < 12) return false;
  if (v.includes(',') && /[A-Za-z]{3,}/.test(v)) return true;
  if (/\b(AQUA|AGENCIES|FEEDS|TRADERS|DISTRIBUTORS)\b/i.test(v) && v.length > 18) return true;
  return false;
}

/** Priority 1 — first row with tokens from ≥2 categories. */
export function detectHeaderRowByTokens(rawRows: string[][]): number | null {
  const limit = Math.min(rawRows.length, SCAN_LIMIT);

  for (let i = 0; i < limit; i++) {
    const row = rawRows[i];
    const nonEmpty = row.filter((c) => String(c).trim()).length;
    if (nonEmpty < 2) continue;
    if (isLikelyTransactionDataRow(row)) continue;

    const categories = matchHeaderTokenCategories(row);
    if (categories.size >= 2) return i;
  }

  return null;
}

/** Priority 3 — legacy text-density heuristic (unchanged behaviour). */
export function suggestHeaderRowHeuristic(rawRows: string[][]): number {
  if (!rawRows.length) return 0;

  let bestIdx = 0;
  let bestScore = 0;
  const limit = Math.min(rawRows.length, SCAN_LIMIT);

  for (let i = 0; i < limit; i++) {
    const row = rawRows[i];
    const cells = row.map((c) => String(c).trim()).filter(Boolean);
    if (cells.length < 2) continue;
    if (isLikelyTransactionDataRow(row)) continue;

    const textLike = cells.filter((c) => !looksNumericCell(c)).length;
    const score = cells.length * 2 + textLike * 3 - i * 0.1;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

/** Main entry — deterministic token detection with heuristic fallback. */
export function suggestHeaderRow(rawRows: string[][]): number {
  if (!rawRows.length) return 0;

  const tokenRow = detectHeaderRowByTokens(rawRows);
  if (tokenRow !== null) return tokenRow;

  return suggestHeaderRowHeuristic(rawRows);
}
