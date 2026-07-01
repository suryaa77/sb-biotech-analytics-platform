import {
  AgingBucket,
  AgingRow,
  AppData,
  DashboardMetrics,
  DealerPerformance,
  EmployeePerformance,
  StockRow,
} from '../models/data.models';
import { formatDisplayDate, formatMonthLabel } from '../utils/date-utils';
import { isSummaryRow } from '../utils/row-filter.utils';

export interface ChartSeries {
  labels: string[];
  values: number[];
}

export interface EmployeeViewModel extends EmployeePerformance {
  outstanding: number;
}

export interface DealerViewModel extends DealerPerformance {
  assignedEmployee: string;
  collectionPct: number;
  lastTransactionIso: string;
  lastTransactionLabel: string;
  riskStatus: 'High Risk' | 'Medium Risk' | 'Low Risk';
}

export interface AnalyticsSnapshot {
  metrics: DashboardMetrics;
  employees: EmployeeViewModel[];
  dealers: DealerViewModel[];
  collectionPriorities: DealerViewModel[];
  agingBuckets: AgingBucket[];
  highRiskDealers: { dealerName: string; amount: number }[];
  stockInsights: { dead: StockRow[]; slow: StockRow[]; fast: StockRow[] };
  charts: {
    salesByEmployee: ChartSeries;
    collectionsByEmployee: ChartSeries;
    salesByDealer: ChartSeries;
    salesTrend: ChartSeries;
    collectionsTrend: ChartSeries;
    outstandingByDealer: ChartSeries;
    targetDistribution: ChartSeries;
    employeeContribution: ChartSeries;
  };
  salesTrendMeta: { text: string; up: boolean } | null;
}

interface EmpAgg {
  code: string;
  name: string;
  sales: number;
  collections: number;
  outstanding: number;
  target: number;
}

interface DealerAgg {
  sales: number;
  collections: number;
  outstanding: number;
  lastDate: string;
  employees: Map<string, number>;
}

function toChartSeries(items: { label: string; value: number }[]): ChartSeries {
  return {
    labels: items.map((i) => i.label),
    values: items.map((i) => i.value),
  };
}

function topEntries(map: Map<string, number>, limit: number, byDate = false): { label: string; value: number }[] {
  let entries = [...map.entries()];
  if (byDate) {
    entries.sort((a, b) => a[0].localeCompare(b[0]));
  } else {
    entries.sort((a, b) => b[1] - a[1]);
  }
  return entries.slice(0, limit).map(([label, value]) => ({
    label: byDate ? formatTrendLabel(label) : label,
    value,
  }));
}

function formatTrendLabel(label: string): string {
  if (label.length >= 7 && label[4] === '-') {
    return formatMonthLabel(label.length === 7 ? label : label.slice(0, 7));
  }
  return label;
}

function dealerRisk(outstanding: number): DealerViewModel['riskStatus'] {
  if (outstanding > 100000) return 'High Risk';
  if (outstanding > 30000) return 'Medium Risk';
  return 'Low Risk';
}

function topKey(map: Map<string, number>): string {
  let top = '';
  let max = 0;
  for (const [key, val] of map) {
    if (val > max) {
      max = val;
      top = key;
    }
  }
  return top;
}

/** Single-pass analytics build — called once per workbook load. */
export function buildAnalyticsSnapshot(data: AppData): AnalyticsSnapshot {
  const sales = data.sales;
  const targets = data.employeeTargets;

  let totalSales = 0;
  let totalCollections = 0;
  let outstandingAmount = 0;

  const empMap = new Map<string, EmpAgg>();
  const dealerMap = new Map<string, DealerAgg>();
  const monthSales = new Map<string, number>();
  const monthCollections = new Map<string, number>();
  const dealerNames = new Set<string>();
  const employeeKeys = new Set<string>();

  for (const row of sales) {
    if (isSummaryRow(row)) continue;

    totalSales += row.sales;
    totalCollections += row.collections;
    outstandingAmount += row.outstanding;

    const empKey = row.employeeCode || row.employeeName;
    if (empKey) {
      employeeKeys.add(empKey);
      const emp = empMap.get(empKey) ?? {
        code: row.employeeCode,
        name: row.employeeName,
        sales: 0,
        collections: 0,
        outstanding: 0,
        target: row.target ?? 0,
      };
      emp.sales += row.sales;
      emp.collections += row.collections;
      emp.outstanding += row.outstanding;
      if (row.target) emp.target = Math.max(emp.target, row.target);
      if (!emp.name) emp.name = row.employeeName;
      if (!emp.code) emp.code = row.employeeCode;
      empMap.set(empKey, emp);
    }

    const dealer = row.dealerName?.trim();
    if (dealer) {
      dealerNames.add(dealer);
      const d = dealerMap.get(dealer) ?? {
        sales: 0,
        collections: 0,
        outstanding: 0,
        lastDate: '',
        employees: new Map<string, number>(),
      };
      d.sales += row.sales;
      d.collections += row.collections;
      d.outstanding += row.outstanding;
      if (row.date && row.date > d.lastDate) d.lastDate = row.date;
      const empLabel = row.employeeName || row.employeeCode;
      if (empLabel) d.employees.set(empLabel, (d.employees.get(empLabel) ?? 0) + 1);
      dealerMap.set(dealer, d);
    }

    const month = row.date?.length >= 7 ? row.date.slice(0, 7) : '';
    if (month) {
      monthSales.set(month, (monthSales.get(month) ?? 0) + row.sales);
      monthCollections.set(month, (monthCollections.get(month) ?? 0) + row.collections);
    }
  }

  for (const emp of empMap.values()) {
    emp.outstanding = Math.max(0, emp.sales - emp.collections);
  }
  for (const d of dealerMap.values()) {
    d.outstanding = Math.max(0, d.sales - d.collections);
  }
  outstandingAmount = Math.max(0, totalSales - totalCollections);

  for (const t of targets) {
    if (isSummaryRow(t)) continue;
    const key = t.employeeCode || t.employeeName;
    if (!key) continue;
    const emp = empMap.get(key) ?? {
      code: t.employeeCode,
      name: t.employeeName,
      sales: 0,
      collections: 0,
      outstanding: 0,
      target: 0,
    };
    emp.target = Math.max(emp.target, t.target);
    if (!emp.name) emp.name = t.employeeName;
    if (!emp.code) emp.code = t.employeeCode;
    empMap.set(key, emp);
    employeeKeys.add(key);
  }

  const employees: EmployeeViewModel[] = [...empMap.values()]
    .map((e) => ({
      employeeCode: e.code,
      employeeName: e.name,
      totalSales: e.sales,
      totalCollections: e.collections,
      salesTarget: e.target,
      outstanding: e.outstanding,
      targetAchievement: e.target > 0 ? (e.sales / e.target) * 100 : 0,
      rank: 0,
    }))
    .sort((a, b) => b.totalSales - a.totalSales);

  employees.forEach((e, i) => (e.rank = i + 1));

  const empSalesMap = new Map<string, number>();
  const empCollMap = new Map<string, number>();
  for (const e of employees) {
    const key = e.employeeName || e.employeeCode;
    if (key) {
      empSalesMap.set(key, e.totalSales);
      empCollMap.set(key, e.totalCollections);
    }
  }

  const dealerSalesMap = new Map<string, number>();
  const dealerOutstandingMap = new Map<string, number>();
  const dealers: DealerViewModel[] = [...dealerMap.entries()]
    .map(([dealerName, v]) => {
      dealerSalesMap.set(dealerName, v.sales);
      dealerOutstandingMap.set(dealerName, v.outstanding);
      const assigned =
        [...v.employees.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Unassigned';
      const collectionPct = v.sales > 0 ? (v.collections / v.sales) * 100 : 0;
      return {
        dealerName,
        totalSales: v.sales,
        totalCollections: v.collections,
        outstandingAmount: v.outstanding,
        assignedEmployee: assigned,
        collectionPct,
        lastTransactionIso: v.lastDate,
        lastTransactionLabel: v.lastDate ? formatDisplayDate(v.lastDate) : 'No transactions',
        riskStatus: dealerRisk(v.outstanding),
      };
    })
    .sort((a, b) => b.totalSales - a.totalSales);

  const achieved = employees.filter((e) => e.targetAchievement >= 100).length;
  const onTrack = employees.filter((e) => e.targetAchievement >= 70 && e.targetAchievement < 100).length;
  const below = employees.filter((e) => e.targetAchievement < 70).length;
  const targetDistribution = [
    { label: 'Target Achieved', value: achieved },
    { label: 'On Track (70–99%)', value: onTrack },
    { label: 'Below Target', value: below },
  ].filter((d) => d.value > 0);

  const employeeContribution =
    totalSales > 0
      ? employees
          .slice(0, 6)
          .map((e) => ({
            label: e.employeeName || e.employeeCode,
            value: Math.round((e.totalSales / totalSales) * 1000) / 10,
          }))
      : [];

  const salesByEmployee = topEntries(empSalesMap, 10);
  const collectionsByEmployee = topEntries(empCollMap, 10);
  const salesByDealer = topEntries(dealerSalesMap, 10);
  const outstandingByDealer = topEntries(dealerOutstandingMap, 8);
  const dailySalesTrend = topEntries(monthSales, 30, true);
  const collectionsTrend = topEntries(monthCollections, 30, true);

  const metrics: DashboardMetrics = {
    totalSales: Math.round(totalSales),
    totalCollections: Math.round(totalCollections),
    outstandingAmount: Math.round(outstandingAmount),
    dealerCount: dealerNames.size,
    employeeCount: employeeKeys.size,
    topEmployee: topKey(empSalesMap),
    topDealer: topKey(dealerSalesMap),
    salesByEmployee,
    salesByDealer,
    collectionsByEmployee,
    outstandingByDealer,
    employeeContribution,
    targetDistribution,
    dailySalesTrend,
    collectionsTrend,
  };

  const collectionPriorities = dealers
    .filter((d) => d.outstandingAmount > 0)
    .sort((a, b) => b.outstandingAmount - a.outstandingAmount)
    .slice(0, 6);

  const salesTrendMeta = trendMeta(dailySalesTrend);

  return {
    metrics,
    employees,
    dealers,
    collectionPriorities,
    agingBuckets: buildAgingBuckets(data.aging, sales),
    highRiskDealers: buildHighRiskDealers(data.aging),
    stockInsights: analyzeStock(data.stock),
    charts: {
      salesByEmployee: toChartSeries(salesByEmployee),
      collectionsByEmployee: toChartSeries(collectionsByEmployee),
      salesByDealer: toChartSeries(salesByDealer),
      salesTrend: toChartSeries(dailySalesTrend),
      collectionsTrend: toChartSeries(collectionsTrend),
      outstandingByDealer: toChartSeries(outstandingByDealer),
      targetDistribution: toChartSeries(targetDistribution),
      employeeContribution: toChartSeries(employeeContribution),
    },
    salesTrendMeta,
  };
}

function trendMeta(items: { label: string; value: number }[]): { text: string; up: boolean } | null {
  if (items.length < 2) return null;
  const mid = Math.floor(items.length / 2);
  const first = items.slice(0, mid).reduce((s, d) => s + d.value, 0);
  const second = items.slice(mid).reduce((s, d) => s + d.value, 0);
  if (first === 0) return null;
  const pct = ((second - first) / first) * 100;
  return { text: `${pct >= 0 ? '↑' : '↓'} ${Math.abs(pct).toFixed(0)}%`, up: pct >= 0 };
}

function buildAgingBuckets(
  aging: AgingRow[],
  sales: { dealerName: string; outstanding: number }[]
): AgingBucket[] {
  const buckets: AgingBucket[] = [
    { label: '0-30 Days', minDays: 0, maxDays: 30, amount: 0, count: 0 },
    { label: '31-60 Days', minDays: 31, maxDays: 60, amount: 0, count: 0 },
    { label: '61-90 Days', minDays: 61, maxDays: 90, amount: 0, count: 0 },
    { label: '90+ Days', minDays: 91, maxDays: null, amount: 0, count: 0 },
  ];

  const rows =
    aging.length > 0
      ? aging
      : sales
          .filter((s) => s.outstanding > 0 && !isSummaryRow(s))
          .map((s) => ({
            dealerName: s.dealerName,
            amount: s.outstanding,
            daysOutstanding: 45,
          }));

  for (const row of rows) {
    const days = 'daysOutstanding' in row ? row.daysOutstanding : 45;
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

function buildHighRiskDealers(aging: AgingRow[]): { dealerName: string; amount: number }[] {
  const byDealer = new Map<string, number>();
  for (const row of aging) {
    if (row.daysOutstanding > 90) {
      byDealer.set(row.dealerName, (byDealer.get(row.dealerName) ?? 0) + row.amount);
    }
  }
  return [...byDealer.entries()]
    .map(([dealerName, amount]) => ({ dealerName, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);
}

function analyzeStock(stock: StockRow[]) {
  if (!stock.length) {
    return { dead: [] as StockRow[], slow: [] as StockRow[], fast: [] as StockRow[] };
  }
  const withRatio = stock.map((s) => ({
    ...s,
    turnover:
      s.openingStock + s.receivedStock > 0 ? s.soldStock / (s.openingStock + s.receivedStock) : 0,
  }));
  return {
    dead: withRatio.filter((s) => s.soldStock === 0 && s.closingStock > 0),
    fast: [...withRatio].sort((a, b) => b.turnover - a.turnover).slice(0, 5),
    slow: withRatio
      .filter((s) => s.soldStock > 0 && s.turnover < 0.2)
      .sort((a, b) => a.turnover - b.turnover)
      .slice(0, 5),
  };
}

/** Per-employee profile slice — built once when route opens. */
export function buildEmployeeProfileView(
  snapshot: AnalyticsSnapshot,
  employeeKey: string,
  sales: AppData['sales']
) {
  const employee =
    snapshot.employees.find((e) => e.employeeCode === employeeKey || e.employeeName === employeeKey) ??
    null;

  if (!employee) return null;

  const rows = sales.filter(
    (r) =>
      !isSummaryRow(r) &&
      (r.employeeCode === employeeKey ||
        r.employeeName === employeeKey ||
        (employee.employeeName && r.employeeName === employee.employeeName))
  );

  const byDealer = new Map<string, { sales: number; collections: number; outstanding: number }>();
  const byMonth = new Map<string, number>();
  let largestInvoice = 0;
  let largestCollection = 0;

  for (const row of rows) {
    const d = byDealer.get(row.dealerName) ?? { sales: 0, collections: 0, outstanding: 0 };
    d.sales += row.sales;
    d.collections += row.collections;
    d.outstanding += row.outstanding;
    byDealer.set(row.dealerName, d);
    if (row.sales > largestInvoice) largestInvoice = row.sales;
    if (row.collections > largestCollection) largestCollection = row.collections;
    const month = row.date?.slice(0, 7);
    if (month) byMonth.set(month, (byMonth.get(month) ?? 0) + row.sales);
  }

  const dealerCoverage = [...byDealer.entries()]
    .map(([dealerName, v]) => ({
      dealerName,
      ...v,
      share: employee.totalSales > 0 ? (v.sales / employee.totalSales) * 100 : 0,
    }))
    .sort((a, b) => b.sales - a.sales);

  const monthlyHistory = [...byMonth.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ym, value]) => ({ label: formatMonthLabel(ym), value }));

  const salesRows = rows.filter((r) => r.sales > 0);
  const avgBilling = salesRows.length
    ? salesRows.reduce((s, r) => s + r.sales, 0) / salesRows.length
    : 0;

  const targetAmount = employee.salesTarget > 0 ? employee.salesTarget : 0;

  const collectionEfficiency =
    employee.totalSales > 0 ? (employee.totalCollections / employee.totalSales) * 100 : 0;

  const salesContribution =
    snapshot.metrics.totalSales > 0
      ? (employee.totalSales / snapshot.metrics.totalSales) * 100
      : 0;

  return {
    employee,
    dealerCoverage,
    monthlyHistory,
    monthlyChart: toChartSeries(monthlyHistory),
    topDealersChart: toChartSeries(
      dealerCoverage.slice(0, 8).map((d) => ({ label: d.dealerName, value: d.sales }))
    ),
    recoveryPriority: dealerCoverage.filter((d) => d.outstanding > 0).slice(0, 5),
    recentTransactions: rows
      .filter((r) => r.date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8)
      .map((r) => ({
        id: r.id,
        date: r.date,
        dealerName: r.dealerName,
        sales: r.sales,
      })),
    avgBilling,
    largestInvoice,
    largestCollection,
    targetAmount,
    collectionEfficiency,
    salesContribution,
    dealerCount: dealerCoverage.length,
    outstanding: employee.outstanding,
  };
}

/** Per-dealer profile slice — built once when route opens. */
export function buildDealerProfileView(
  snapshot: AnalyticsSnapshot,
  dealerName: string,
  sales: AppData['sales']
) {
  const dealer = snapshot.dealers.find((d) => d.dealerName === dealerName) ?? null;
  if (!dealer) return null;

  const rows = sales.filter((r) => r.dealerName === dealerName && !isSummaryRow(r));

  const contributionPct =
    snapshot.metrics.totalSales > 0 ? (dealer.totalSales / snapshot.metrics.totalSales) * 100 : 0;

  const collectionEfficiency =
    dealer.totalSales > 0 ? (dealer.totalCollections / dealer.totalSales) * 100 : 0;

  const region = rows.map((r) => r.area).find(Boolean) ?? 'Not specified';

  const salesRows = rows.filter((r) => r.sales > 0 && r.date).sort((a, b) => b.date.localeCompare(a.date));
  const colRows = rows.filter((r) => r.collections > 0 && r.date).sort((a, b) => b.date.localeCompare(a.date));

  const lastInvoice = salesRows[0]?.date ?? '';
  const lastPayment = colRows[0]?.date ?? '';

  const paymentMonths = new Set(rows.filter((r) => r.collections > 0).map((r) => r.date?.slice(0, 7)));

  const invoiceRows = rows.filter((r) => r.sales > 0);
  const avgOrderValue = invoiceRows.length
    ? invoiceRows.reduce((s, r) => s + r.sales, 0) / invoiceRows.length
    : 0;

  const byMonth = new Map<string, { sales: number; collections: number }>();
  for (const row of rows) {
    const m = row.date?.slice(0, 7);
    if (!m) continue;
    const existing = byMonth.get(m) ?? { sales: 0, collections: 0 };
    existing.sales += row.sales;
    existing.collections += row.collections;
    byMonth.set(m, existing);
  }

  const timeline = [...byMonth.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ym, v]) => ({ label: ym, sales: v.sales, collections: v.collections }));

  const recoveryNotes: string[] = [];
  if (dealer.outstandingAmount > 100000) {
    recoveryNotes.push('Escalate to regional manager — outstanding exceeds Rs 1,00,000.');
  } else if (dealer.outstandingAmount > 30000) {
    recoveryNotes.push('Schedule priority collection follow-up this week.');
  }
  if (collectionEfficiency < 50 && dealer.totalSales > 0) {
    recoveryNotes.push(`Collection efficiency is ${collectionEfficiency.toFixed(0)}% — below threshold.`);
  }
  if (!recoveryNotes.length) {
    recoveryNotes.push('Account within acceptable limits — maintain regular follow-up.');
  }

  const managementNotes = [
    `Contributes ${contributionPct.toFixed(1)}% of total team sales.`,
    `Assigned to ${dealer.assignedEmployee}.`,
    `${paymentMonths.size} month(s) with collection activity in this review period.`,
    `Average order value: Rs ${avgOrderValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}.`,
  ];

  return {
    dealer,
    assignedEmployee: dealer.assignedEmployee,
    region,
    contributionPct,
    collectionEfficiency,
    riskStatus: dealer.riskStatus,
    lastInvoice,
    lastPayment,
    paymentFrequency: paymentMonths.size,
    avgOrderValue,
    timeline,
    timelineChart: toChartSeries(timeline.map((t) => ({ label: t.label, value: t.sales }))),
    recoveryNotes,
    managementNotes,
  };
}
