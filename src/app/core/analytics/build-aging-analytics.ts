import { ChartSeries } from '../analytics/build-analytics-snapshot';
import { AgingBucket, AgingRow } from '../models/data.models';
import {
  DealerRiskLevel,
  buildAgingBucketsFromRows,
  buildDealerContext,
  classifyDealerRisk,
  enrichAgingRows,
  mergeDealerMappings,
  priorityForDays,
} from '../utils/aging.utils';
import { DealerMappingRecord } from '../services/aging-storage.service';

export interface RecoveryPriorityRow {
  dealer: string;
  employee: string;
  amount: number;
  days: number;
  priority: string;
  risk: DealerRiskLevel;
}

export interface AgingAnalyticsSnapshot {
  buckets: AgingBucket[];
  kpis: {
    totalOutstanding: number;
    dealerCount: number;
    highRiskDealers: number;
    overdue90: number;
    avgAgingDays: number;
    collectionEfficiency: number;
    recoveryTarget: number;
    criticalExposure: number;
  };
  executiveSummary: string[];
  totals: {
    invoices: number;
    amount: number;
    overdue90Amount: number;
    overdue90Count: number;
  };
  charts: {
    bucketDistribution: ChartSeries;
    recoveryPriority: ChartSeries;
    employeeExposure: ChartSeries;
    dealerRisk: ChartSeries;
    outstandingByBucket: ChartSeries;
    topOverdueDealers: ChartSeries;
    regionAging: ChartSeries;
    employeeRecovery: ChartSeries;
  };
  recoveryTable: RecoveryPriorityRow[];
  recommendations: string[];
  highRiskDealers: { dealerName: string; amount: number; risk: DealerRiskLevel }[];
  dealerRiskMatrix: { dealer: string; outstanding: number; maxDays: number; risk: DealerRiskLevel }[];
}

function toChartSeries(items: { label: string; value: number }[]): ChartSeries {
  return { labels: items.map((i) => i.label), values: items.map((i) => i.value) };
}

function topN(map: Map<string, number>, limit: number): { label: string; value: number }[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, value]) => ({ label, value }));
}

function formatCompact(n: number): string {
  if (n >= 10000000) return `${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `${(n / 100000).toFixed(2)} L`;
  return n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function buildAgingAnalytics(
  aging: AgingRow[],
  sales: { dealerName: string; employeeName: string; employeeCode: string; area: string; sales: number; collections: number }[],
  dealerMappings: Record<string, DealerMappingRecord> = {}
): AgingAnalyticsSnapshot {
  const context = mergeDealerMappings(buildDealerContext(sales), dealerMappings);
  const rows = enrichAgingRows(aging, context);
  const buckets = buildAgingBucketsFromRows(aging);

  const employeeMap = new Map<string, number>();
  const employeeRecovery = new Map<string, number>();
  const dealerRiskMap = new Map<string, number>();
  const regionMap = new Map<string, number>();
  const overdueDealerMap = new Map<string, number>();
  const dealerSales = new Map<string, number>();
  const dealerAgg = new Map<string, { outstanding: number; maxDays: number; overdueCount: number }>();

  let overdue90Amount = 0;
  let overdue90Count = 0;
  let totalDays = 0;

  for (const s of sales) {
    const d = s.dealerName?.trim();
    if (!d) continue;
    dealerSales.set(d, (dealerSales.get(d) ?? 0) + s.sales);
  }

  for (const row of rows) {
    totalDays += row.daysOutstanding;
    employeeMap.set(row.employeeName, (employeeMap.get(row.employeeName) ?? 0) + row.amount);
    regionMap.set(row.region, (regionMap.get(row.region) ?? 0) + row.amount);

    const agg = dealerAgg.get(row.dealerName) ?? { outstanding: 0, maxDays: 0, overdueCount: 0 };
    agg.outstanding += row.amount;
    agg.maxDays = Math.max(agg.maxDays, row.daysOutstanding);
    if (row.daysOutstanding > 60) agg.overdueCount += 1;
    dealerAgg.set(row.dealerName, agg);

    if (row.daysOutstanding > 60) {
      dealerRiskMap.set(row.dealerName, (dealerRiskMap.get(row.dealerName) ?? 0) + row.amount);
    }
    if (row.daysOutstanding > 90) {
      overdueDealerMap.set(row.dealerName, (overdueDealerMap.get(row.dealerName) ?? 0) + row.amount);
      overdue90Amount += row.amount;
      overdue90Count += 1;
    }
    if (row.reviewStatus === 'recovered') {
      employeeRecovery.set(row.employeeName, (employeeRecovery.get(row.employeeName) ?? 0) + row.amount);
    }
  }

  const totalAmount = rows.reduce((s, r) => s + r.amount, 0);
  const totalSales = sales.reduce((s, r) => s + r.sales, 0);
  const totalCollections = sales.reduce((s, r) => s + r.collections, 0);
  const collectionEfficiency = totalSales > 0 ? (totalCollections / totalSales) * 100 : 0;
  const avgAgingDays = rows.length ? totalDays / rows.length : 0;
  const bucket90 = buckets.find((b) => b.label.includes('90'))?.amount ?? 0;
  const bucket90Pct = totalAmount > 0 ? (bucket90 / totalAmount) * 100 : 0;

  const dealerRiskMatrix = [...dealerAgg.entries()]
    .map(([dealer, v]) => ({
      dealer,
      outstanding: v.outstanding,
      maxDays: v.maxDays,
      risk: classifyDealerRisk(v.outstanding, v.maxDays, v.overdueCount, dealerSales.get(dealer) ?? 0),
    }))
    .sort((a, b) => b.outstanding - a.outstanding);

  const highRiskDealers = dealerRiskMatrix
    .filter((d) => d.risk === 'High' || d.risk === 'Critical')
    .map((d) => ({ dealerName: d.dealer, amount: d.outstanding, risk: d.risk }));

  const recoveryTable = [...rows]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 20)
    .map((r) => {
      const agg = dealerAgg.get(r.dealerName)!;
      return {
        dealer: r.dealerName,
        employee: r.employeeName,
        amount: r.amount,
        days: r.daysOutstanding,
        priority: priorityForDays(r.daysOutstanding),
        risk: classifyDealerRisk(agg.outstanding, agg.maxDays, agg.overdueCount, dealerSales.get(r.dealerName) ?? 0),
      };
    });

  const recoveryPriority = recoveryTable
    .filter((r) => r.priority === 'Critical' || r.priority === 'High')
    .slice(0, 8)
    .map((r) => ({ label: r.dealer, value: r.amount }));

  const recommendations: string[] = [];
  const executiveSummary: string[] = [];

  if (bucket90Pct > 0) {
    executiveSummary.push(
      `${bucket90Pct.toFixed(0)}% of outstanding lies in the 90+ day bucket.`
    );
  }

  const top3Emp = topN(employeeMap, 3);
  const top3Sum = top3Emp.reduce((s, e) => s + e.value, 0);
  if (totalAmount > 0 && top3Emp.length >= 3) {
    executiveSummary.push(
      `Three employees account for ${((top3Sum / totalAmount) * 100).toFixed(0)}% of overdue collections.`
    );
  }

  const topRegion = topN(regionMap, 1)[0];
  if (topRegion) {
    executiveSummary.push(`The ${topRegion.label} region contributes the highest aging exposure.`);
  }

  const top10Recovery = dealerRiskMatrix.slice(0, 10).reduce((s, d) => s + d.outstanding, 0);
  if (top10Recovery > 0) {
    executiveSummary.push(
      `Immediate recovery from the top ten dealers can recover ₹${formatCompact(top10Recovery)}.`
    );
  }

  for (const d of dealerRiskMatrix.filter((x) => x.maxDays > 120).slice(0, 3)) {
    recommendations.push(`${d.dealer} overdue for more than 120 days — immediate collection visit recommended.`);
  }

  for (const d of dealerRiskMatrix.filter((x) => {
    const salesAmt = dealerSales.get(x.dealer) ?? 0;
    return salesAmt > 0 && x.outstanding > salesAmt;
  }).slice(0, 2)) {
    recommendations.push(`${d.dealer}: outstanding exceeds quarterly sales — escalate to Regional Manager.`);
  }

  for (const d of dealerRiskMatrix.filter((x) => x.maxDays > 90).slice(0, 2)) {
    const count = dealerAgg.get(d.dealer)?.overdueCount ?? 0;
    if (count >= 2) {
      recommendations.push(`${d.dealer} has multiple overdue invoices — freeze further credit until recovery.`);
    }
  }

  if (!recommendations.length) {
    recommendations.push('Aging profile is within acceptable limits for the review period.');
  }
  if (!executiveSummary.length) {
    executiveSummary.push('Outstanding distribution is balanced across buckets and regions.');
  }

  return {
    buckets,
    kpis: {
      totalOutstanding: totalAmount,
      dealerCount: dealerAgg.size,
      highRiskDealers: highRiskDealers.length,
      overdue90: overdue90Amount,
      avgAgingDays: Math.round(avgAgingDays),
      collectionEfficiency: Math.round(collectionEfficiency),
      recoveryTarget: Math.round(totalAmount * 0.7),
      criticalExposure: highRiskDealers.reduce((s, d) => s + d.amount, 0),
    },
    executiveSummary,
    totals: {
      invoices: rows.length,
      amount: totalAmount,
      overdue90Amount,
      overdue90Count,
    },
    charts: {
      bucketDistribution: toChartSeries(buckets.map((b) => ({ label: b.label, value: b.amount }))),
      recoveryPriority: toChartSeries(recoveryPriority),
      employeeExposure: toChartSeries(topN(employeeMap, 8)),
      dealerRisk: toChartSeries(topN(dealerRiskMap, 8)),
      outstandingByBucket: toChartSeries(buckets.map((b) => ({ label: b.label, value: b.amount }))),
      topOverdueDealers: toChartSeries(topN(overdueDealerMap, 20)),
      regionAging: toChartSeries(topN(regionMap, 8)),
      employeeRecovery: toChartSeries(topN(employeeRecovery, 8)),
    },
    recoveryTable,
    recommendations,
    highRiskDealers,
    dealerRiskMatrix: dealerRiskMatrix.slice(0, 15),
  };
}
