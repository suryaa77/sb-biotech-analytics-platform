import { SalesRow } from '../models/data.models';
import { calendarQuarterFromMonth, quarterLabelFromParts } from './date-utils';

export type CalendarQuarter = 1 | 2 | 3 | 4;

export const TARGETS_SHEET_EMPLOYEE_COLUMN_INDEX = 0;

/** TARGETS layout: col0 = Employee, col1 = Q1 … col4 = Q4. */
export function targetsSheetQuarterColumnIndex(quarter: CalendarQuarter): number {
  return quarter;
}

/** True when the sheet has quarterly target columns (Q1–Q4). */
export function hasQuarterlyTargetColumns(columns: string[]): boolean {
  const norms = new Set(columns.map((c) => c.trim().toLowerCase()));
  return norms.has('q1') && norms.has('q2') && norms.has('q3') && norms.has('q4');
}

/** Resolve header name for Q1–Q4, or positional fallback. */
export function findQuarterTargetColumn(
  columns: string[],
  quarter: CalendarQuarter
): string | null {
  const label = `Q${quarter}`;
  const byName = columns.find((c) => c.trim().toLowerCase() === label.toLowerCase());
  if (byName) return byName;
  const idx = targetsSheetQuarterColumnIndex(quarter);
  return columns[idx] ?? null;
}

/**
 * Parse quarter from workbook filename.
 * Examples: 2Q26.xlsx → Q2, 1Q2026 → Q1, Q3_FY26 → Q3
 */
export function parseQuarterFromWorkbookName(fileName: string): CalendarQuarter | null {
  const base = fileName.replace(/\.[^.]+$/i, '').trim();
  if (!base) return null;

  const leading = base.match(/^([1-4])Q(\d{2,4})\b/i);
  if (leading) return Number(leading[1]) as CalendarQuarter;

  const embedded = base.match(/(?:^|[^0-9])([1-4])Q(\d{2,4})(?:[^0-9]|$)/i);
  if (embedded) return Number(embedded[1]) as CalendarQuarter;

  const qFirst = base.match(/\bQ([1-4])(?:\b|[^0-9])/i);
  if (qFirst) return Number(qFirst[1]) as CalendarQuarter;

  return null;
}

export function parseQuarterFromReviewLabel(quarter: string): CalendarQuarter | null {
  const m = String(quarter ?? '').trim().match(/^Q([1-4])$/i);
  return m ? (Number(m[1]) as CalendarQuarter) : null;
}

/** Dominant calendar quarter from transaction dates (sales + collections). */
export function parseQuarterFromSalesRows(salesRows: Pick<SalesRow, 'date' | 'sales' | 'collections'>[]): CalendarQuarter | null {
  const weights = new Map<CalendarQuarter, number>();

  for (const row of salesRows) {
    const d = String(row.date ?? '');
    if (d.length < 7) continue;
    const month = Number(d.slice(5, 7));
    const year = Number(d.slice(0, 4));
    if (!month || !year) continue;
    const q = calendarQuarterFromMonth(month);
    weights.set(q, (weights.get(q) ?? 0) + row.sales + row.collections);
  }

  const top = [...weights.entries()].sort((a, b) => b[1] - a[1])[0];
  return top?.[0] ?? null;
}

/**
 * Active target quarter for TARGETS sheet column selection.
 * Priority: workbook filename → transaction dates.
 */
export function resolveActiveTargetQuarter(input: {
  workbookName?: string;
  salesRows?: Pick<SalesRow, 'date' | 'sales' | 'collections'>[];
}): CalendarQuarter | null {
  const fromName = parseQuarterFromWorkbookName(input.workbookName ?? '');
  if (fromName) return fromName;

  if (input.salesRows?.length) {
    return parseQuarterFromSalesRows(input.salesRows);
  }

  return null;
}

export function formatTargetQuarterLabel(quarter: CalendarQuarter, financialYear?: number): string {
  if (financialYear) return quarterLabelFromParts(quarter, financialYear);
  return `Q${quarter}`;
}
