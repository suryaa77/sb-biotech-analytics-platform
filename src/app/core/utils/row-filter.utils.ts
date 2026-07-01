import { SalesRow } from '../models/data.models';
import { EmployeePerformance } from '../models/data.models';

const SUMMARY_PATTERNS = [
  /^(SALE|COLLECTION|OUTSTANDING)\s*:?\s*/i,
  /^(TOTAL|SUB\s*TOTAL|SUBTOTAL|GRAND\s*TOTAL|SUMMARY)\b/i,
  /^GRAND\b/i,
];

/** Detect Excel subtotal / summary rows that must not appear as dealers or employees. */
export function isSummaryRow(row: {
  dealerName?: string;
  employeeCode?: string;
  employeeName?: string;
}): boolean {
  const dealer = String(row.dealerName ?? '').trim();
  const employee = String(row.employeeName || row.employeeCode || '').trim();

  for (const label of [dealer, employee]) {
    if (!label) continue;
    if (SUMMARY_PATTERNS.some((p) => p.test(label))) return true;
    if (/^[\d,.\s]+\s*\/\s*-?\s*$/i.test(label)) return true;
    if (/^\d{4,}[\d,.\/\-]*$/i.test(label) && !/[a-zA-Z]{3,}/.test(label)) return true;
  }

  if (!dealer && !employee) return true;

  return false;
}

export function filterBusinessRows<T extends SalesRow>(rows: T[]): T[] {
  return rows.filter((r) => !isSummaryRow(r) && (r.dealerName || r.employeeCode || r.employeeName));
}

export function employeeRowKey(row: { employeeCode: string; employeeName: string }): string {
  return row.employeeCode || row.employeeName;
}

/** Match sales rows to a specific employee — prefers name over shared codes. */
export function matchesEmployee(
  row: { employeeCode: string; employeeName: string },
  emp: EmployeePerformance | { employeeCode: string; employeeName: string }
): boolean {
  if (emp.employeeName && row.employeeName) {
    return row.employeeName.trim().toLowerCase() === emp.employeeName.trim().toLowerCase();
  }
  if (emp.employeeCode && row.employeeCode) {
    return row.employeeCode.trim().toLowerCase() === emp.employeeCode.trim().toLowerCase();
  }
  return employeeRowKey(row) === employeeRowKey(emp);
}

export function employeeFileSlug(emp: EmployeePerformance): string {
  const parts = [
    emp.rank > 0 ? `rank${emp.rank}` : '',
    emp.employeeCode,
    emp.employeeName,
  ].filter(Boolean);
  const raw = parts.join('-') || 'employee';
  return raw.replace(/[^\w\-]+/g, '-').replace(/-+/g, '-');
}
