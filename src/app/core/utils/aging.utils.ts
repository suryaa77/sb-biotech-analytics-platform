import { AgingBucket, AgingRow } from '../models/data.models';
import { DealerMappingRecord } from '../services/aging-storage.service';

export const AGING_BUCKET_DEFS: Pick<AgingBucket, 'label' | 'minDays' | 'maxDays'>[] = [
  { label: '0-30 Days', minDays: 0, maxDays: 30 },
  { label: '31-60 Days', minDays: 31, maxDays: 60 },
  { label: '61-90 Days', minDays: 61, maxDays: 90 },
  { label: '90+ Days', minDays: 91, maxDays: null },
];

export type AgingPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export type DealerRiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export interface ReviewAgingRow extends AgingRow {
  employeeName: string;
  region: string;
  bucketLabel: string;
  priority: AgingPriority;
  needsMapping: boolean;
}

export interface AgingValidationIssue {
  rowId: string;
  dealerName: string;
  invoiceNo: string;
  field?: string;
  message: string;
  severity: 'error' | 'warn';
}

export interface ReviewProgress {
  total: number;
  reviewed: number;
  pending: number;
  errors: number;
  warnings: number;
  completionPct: number;
}

export function bucketLabelForDays(days: number): string {
  if (days > 90) return '90+ Days';
  if (days > 60) return '61-90 Days';
  if (days > 30) return '31-60 Days';
  return '0-30 Days';
}

export function daysForBucketLabel(label: string): number {
  const def = AGING_BUCKET_DEFS.find((b) => b.label === label);
  return def?.minDays ?? 0;
}

export function priorityForDays(days: number): AgingPriority {
  if (days > 120) return 'Critical';
  if (days > 90) return 'Critical';
  if (days > 60) return 'High';
  if (days > 30) return 'Medium';
  return 'Low';
}

export function daysSinceInvoice(iso: string): number {
  if (!iso) return 0;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today.getTime() - d.getTime()) / 86_400_000));
}

export function buildDealerContext(
  sales: { dealerName: string; employeeName: string; employeeCode: string; area: string }[]
): Map<string, DealerMappingRecord> {
  const byDealer = new Map<string, DealerMappingRecord>();
  for (const row of sales) {
    const dealer = row.dealerName?.trim();
    if (!dealer || byDealer.has(dealer)) continue;
    byDealer.set(dealer, {
      employeeName: row.employeeName || row.employeeCode || '',
      region: row.area?.trim() || '',
    });
  }
  return byDealer;
}

export function mergeDealerMappings(
  salesContext: Map<string, DealerMappingRecord>,
  savedMappings: Record<string, DealerMappingRecord>
): Map<string, DealerMappingRecord> {
  const merged = new Map(salesContext);
  for (const [dealer, mapping] of Object.entries(savedMappings)) {
    merged.set(dealer, mapping);
  }
  return merged;
}

export function enrichAgingRows(
  rows: AgingRow[],
  dealerContext: Map<string, DealerMappingRecord>
): ReviewAgingRow[] {
  return rows.map((row) => {
    const dealer = row.dealerName?.trim() ?? '';
    const saved = row.employeeName
      ? { employeeName: row.employeeName, region: row.region ?? '' }
      : dealerContext.get(dealer);
    const employeeName = saved?.employeeName?.trim() || '';
    const region = saved?.region?.trim() || row.region?.trim() || '';
    const needsMapping = !employeeName || employeeName === 'Unassigned';
    const days =
      row.daysOutstanding > 0
        ? row.daysOutstanding
        : row.dueDate
          ? daysSinceInvoice(row.dueDate)
          : daysSinceInvoice(row.invoiceDate);
    const bucketLabel = row.bucket?.trim() || bucketLabelForDays(days);
    return {
      ...row,
      daysOutstanding: days,
      employeeName: needsMapping ? 'Needs Mapping' : employeeName,
      region: region || (needsMapping ? '—' : 'Unspecified'),
      bucketLabel,
      priority: (row.priority as AgingPriority) || priorityForDays(days),
      needsMapping,
    };
  });
}

export function validateAgingRows(
  rows: AgingRow[],
  dealerContext: Map<string, DealerMappingRecord>,
  savedMappings: Record<string, DealerMappingRecord>
): AgingValidationIssue[] {
  const issues: AgingValidationIssue[] = [];
  const invoiceKeys = new Set<string>();
  const mappings = mergeDealerMappings(dealerContext, savedMappings);
  const knownEmployees = new Set<string>();
  const knownRegions = new Set<string>();
  for (const m of mappings.values()) {
    if (m.employeeName) knownEmployees.add(m.employeeName);
    if (m.region) knownRegions.add(m.region);
  }

  for (const row of rows) {
    const dealer = row.dealerName?.trim();
    const invoice = row.invoiceNo?.trim() || row.voucherNo?.trim();

    if (!dealer) {
      issues.push({ rowId: row.id, dealerName: '', invoiceNo: invoice ?? '', field: 'dealerName', message: 'Missing dealer', severity: 'error' });
    }

    if (!invoice) {
      issues.push({ rowId: row.id, dealerName: dealer ?? '', invoiceNo: '', field: 'invoiceNo', message: 'Missing invoice / voucher number', severity: 'warn' });
    }

    if (row.amount < 0) {
      issues.push({ rowId: row.id, dealerName: dealer ?? '', invoiceNo: invoice ?? '', field: 'amount', message: 'Negative outstanding', severity: 'error' });
    } else if (row.amount === 0) {
      issues.push({ rowId: row.id, dealerName: dealer ?? '', invoiceNo: invoice ?? '', field: 'amount', message: 'Zero outstanding', severity: 'warn' });
    }

    if (row.daysOutstanding < 0) {
      issues.push({ rowId: row.id, dealerName: dealer ?? '', invoiceNo: invoice ?? '', field: 'daysOutstanding', message: 'Invalid days outstanding', severity: 'error' });
    }

    if (row.invoiceDate && Number.isNaN(new Date(row.invoiceDate).getTime())) {
      issues.push({ rowId: row.id, dealerName: dealer ?? '', invoiceNo: invoice ?? '', field: 'invoiceDate', message: 'Invalid invoice date', severity: 'error' });
    }

    if (!row.bucket && !row.daysOutstanding && !row.invoiceDate && !row.dueDate) {
      issues.push({ rowId: row.id, dealerName: dealer ?? '', invoiceNo: invoice ?? '', message: 'Missing bucket / days / dates', severity: 'warn' });
    }

    if (dealer) {
      const mapped = mappings.get(dealer);
      if (!mapped?.employeeName) {
        issues.push({ rowId: row.id, dealerName: dealer, invoiceNo: invoice ?? '', message: 'Dealer not mapped to employee', severity: 'warn' });
      } else if (!knownEmployees.has(mapped.employeeName) && !row.employeeName) {
        issues.push({ rowId: row.id, dealerName: dealer, invoiceNo: invoice ?? '', message: 'Unknown employee', severity: 'warn' });
      }
      if (mapped?.region && !knownRegions.has(mapped.region) && mapped.region !== 'Unspecified') {
        // region from mapping is always valid once saved
      }
    }

    if (dealer && invoice) {
      const key = `${dealer.toLowerCase()}|${invoice.toLowerCase()}`;
      if (invoiceKeys.has(key)) {
        issues.push({ rowId: row.id, dealerName: dealer, invoiceNo: invoice, message: 'Duplicate invoice', severity: 'error' });
      }
      invoiceKeys.add(key);
    }
  }

  return issues;
}

export function rowHasError(rowId: string, issues: AgingValidationIssue[]): boolean {
  return issues.some((i) => i.rowId === rowId && i.severity === 'error');
}

export function rowHasWarning(rowId: string, issues: AgingValidationIssue[]): boolean {
  return issues.some((i) => i.rowId === rowId && i.severity === 'warn');
}

export function buildReviewProgress(
  rows: AgingRow[],
  issues: AgingValidationIssue[]
): ReviewProgress {
  const errorRows = new Set(issues.filter((i) => i.severity === 'error').map((i) => i.rowId));
  const warnRows = new Set(issues.filter((i) => i.severity === 'warn').map((i) => i.rowId));
  const reviewed = rows.filter((r) => r.reviewStatus === 'reviewed' || r.reviewStatus === 'recovered').length;
  const pending = rows.length - reviewed;
  const completionPct = rows.length ? Math.round((reviewed / rows.length) * 100) : 0;
  return {
    total: rows.length,
    reviewed,
    pending,
    errors: errorRows.size,
    warnings: warnRows.size,
    completionPct,
  };
}

export function buildAgingBucketsFromRows(rows: AgingRow[]): AgingBucket[] {
  const buckets: AgingBucket[] = AGING_BUCKET_DEFS.map((b) => ({ ...b, amount: 0, count: 0 }));
  for (const row of rows) {
    const days = row.daysOutstanding > 0 ? row.daysOutstanding : daysSinceInvoice(row.invoiceDate);
    const bucket = buckets.find((b) =>
      b.maxDays === null ? days >= b.minDays : days >= b.minDays && days <= b.maxDays
    );
    if (bucket) {
      bucket.amount += row.amount;
      bucket.count += 1;
    }
  }
  return buckets;
}

export function classifyDealerRisk(
  outstanding: number,
  maxDays: number,
  overdueInvoiceCount: number,
  quarterlySales = 0
): DealerRiskLevel {
  let score = 0;
  if (maxDays > 120) score += 3;
  else if (maxDays > 90) score += 2;
  else if (maxDays > 60) score += 1;
  if (overdueInvoiceCount >= 3) score += 2;
  else if (overdueInvoiceCount >= 2) score += 1;
  if (quarterlySales > 0 && outstanding > quarterlySales) score += 2;
  else if (outstanding > 100000) score += 1;
  if (score >= 5) return 'Critical';
  if (score >= 3) return 'High';
  if (score >= 1) return 'Medium';
  return 'Low';
}
