import { Injectable, computed } from '@angular/core';
import {
  AgingBucket,
  AgingRow,
  DashboardMetrics,
  DealerPerformance,
  EmployeePerformance,
  StockRow,
} from '../models/data.models';
import { DataStoreService } from './data-store.service';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  readonly metrics = computed(() => this.computeDashboard(this.store.data()));

  readonly employeePerformance = computed(() =>
    this.computeEmployeePerformance(
      this.store.data().sales,
      this.store.data().employeeTargets
    )
  );

  readonly dealerPerformance = computed(() =>
    this.computeDealerPerformance(this.store.data().sales)
  );

  readonly agingBuckets = computed(() =>
    this.computeAgingBuckets(this.store.data().aging, this.store.data().sales)
  );

  readonly highRiskDealers = computed(() => {
    const aging = this.store.data().aging;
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
  });

  readonly stockInsights = computed(() => this.analyzeStock(this.store.data().stock));

  constructor(private readonly store: DataStoreService) {}

  private computeDashboard(data: {
    sales: {
      sales: number;
      collections: number;
      outstanding: number;
      employeeCode: string;
      employeeName: string;
      dealerName: string;
      date: string;
    }[];
  }): DashboardMetrics {
    const sales = data.sales;
    const totalSales = sales.reduce((s, r) => s + r.sales, 0);
    const totalCollections = sales.reduce((s, r) => s + r.collections, 0);
    const outstandingAmount = sales.reduce((s, r) => s + r.outstanding, 0);

    const dealers = new Set(sales.map((r) => r.dealerName).filter(Boolean));
    const employees = new Set(
      sales.map((r) => r.employeeCode || r.employeeName).filter(Boolean)
    );

    const empSales = this.groupSumByEmployee(sales);
    const dealerSales = this.groupSum(sales, 'dealerName', 'sales');
    const dailySales = this.groupSum(sales, 'date', 'sales');
    const dailyCollections = this.groupSum(sales, 'date', 'collections');

    const topEmployee = this.topKey(empSales);
    const topDealer = this.topKey(dealerSales);

    return {
      totalSales,
      totalCollections,
      outstandingAmount,
      dealerCount: dealers.size,
      employeeCount: employees.size,
      topEmployee: topEmployee || '—',
      topDealer: topDealer || '—',
      salesByEmployee: this.toChartData(empSales, 8),
      salesByDealer: this.toChartData(dealerSales, 8),
      dailySalesTrend: this.toChartData(dailySales, 30, true),
      collectionsTrend: this.toChartData(dailyCollections, 30, true),
    };
  }

  private computeEmployeePerformance(
    sales: {
      employeeCode: string;
      employeeName: string;
      sales: number;
      collections: number;
      target?: number;
    }[],
    targets: { employeeCode: string; employeeName: string; target: number }[]
  ): EmployeePerformance[] {
    const map = new Map<
      string,
      { code: string; name: string; sales: number; collections: number; target: number }
    >();

    for (const row of sales) {
      const key = row.employeeCode || row.employeeName;
      if (!key) continue;
      const existing = map.get(key) ?? {
        code: row.employeeCode,
        name: row.employeeName,
        sales: 0,
        collections: 0,
        target: row.target ?? 0,
      };
      existing.sales += row.sales;
      existing.collections += row.collections;
      if (row.target) existing.target = Math.max(existing.target, row.target);
      map.set(key, existing);
    }

    for (const t of targets) {
      const key = t.employeeCode || t.employeeName;
      if (!key) continue;
      const existing = map.get(key) ?? {
        code: t.employeeCode,
        name: t.employeeName,
        sales: 0,
        collections: 0,
        target: 0,
      };
      existing.target = Math.max(existing.target, t.target);
      if (!existing.name) existing.name = t.employeeName;
      if (!existing.code) existing.code = t.employeeCode;
      map.set(key, existing);
    }

    const results = [...map.values()].map((e) => ({
      employeeCode: e.code,
      employeeName: e.name,
      totalSales: e.sales,
      totalCollections: e.collections,
      targetAchievement: e.target > 0 ? (e.sales / e.target) * 100 : 0,
      rank: 0,
    }));

    results.sort((a, b) => b.totalSales - a.totalSales);
    results.forEach((r, i) => (r.rank = i + 1));
    return results;
  }

  private computeDealerPerformance(
    sales: { dealerName: string; sales: number; collections: number; outstanding: number }[]
  ): DealerPerformance[] {
    const map = new Map<string, { sales: number; collections: number; outstanding: number }>();

    for (const row of sales) {
      if (!row.dealerName) continue;
      const existing = map.get(row.dealerName) ?? { sales: 0, collections: 0, outstanding: 0 };
      existing.sales += row.sales;
      existing.collections += row.collections;
      existing.outstanding += row.outstanding;
      map.set(row.dealerName, existing);
    }

    return [...map.entries()]
      .map(([dealerName, v]) => ({
        dealerName,
        totalSales: v.sales,
        totalCollections: v.collections,
        outstandingAmount: v.outstanding,
      }))
      .sort((a, b) => b.totalSales - a.totalSales);
  }

  private computeAgingBuckets(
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
            .filter((s) => s.outstanding > 0)
            .map((s) => ({
              dealerName: s.dealerName,
              amount: s.outstanding,
              daysOutstanding: 45,
            }));

    for (const row of rows) {
      const days = 'daysOutstanding' in row ? row.daysOutstanding : 45;
      const amount = row.amount;
      const bucket = buckets.find((b) =>
        b.maxDays === null ? days >= b.minDays : days >= b.minDays && days <= b.maxDays
      );
      if (bucket) {
        bucket.amount += amount;
        bucket.count += 1;
      }
    }

    return buckets;
  }

  private analyzeStock(stock: StockRow[]) {
    if (!stock.length) {
      return { dead: [] as StockRow[], slow: [] as StockRow[], fast: [] as StockRow[] };
    }

    const withRatio = stock.map((s) => ({
      ...s,
      turnover: s.openingStock + s.receivedStock > 0 ? s.soldStock / (s.openingStock + s.receivedStock) : 0,
    }));

    const dead = withRatio.filter((s) => s.soldStock === 0 && s.closingStock > 0);
    const fast = [...withRatio].sort((a, b) => b.turnover - a.turnover).slice(0, 5);
    const slow = withRatio
      .filter((s) => s.soldStock > 0 && s.turnover < 0.2)
      .sort((a, b) => a.turnover - b.turnover)
      .slice(0, 5);

    return { dead, slow, fast };
  }

  private groupSumByEmployee(
    rows: { employeeCode: string; employeeName: string; sales: number }[]
  ): Map<string, number> {
    const map = new Map<string, number>();
    for (const row of rows) {
      const key = row.employeeName || row.employeeCode || 'Unknown';
      map.set(key, (map.get(key) ?? 0) + row.sales);
    }
    return map;
  }

  private groupSum<T extends Record<string, unknown>>(
    rows: T[],
    groupKey: keyof T,
    valueKey: keyof T
  ): Map<string, number> {
    const map = new Map<string, number>();
    for (const row of rows) {
      const key = String(row[groupKey] ?? 'Unknown');
      map.set(key, (map.get(key) ?? 0) + Number(row[valueKey] ?? 0));
    }
    return map;
  }

  private topKey(map: Map<string, number>): string {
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

  private toChartData(
    map: Map<string, number>,
    limit: number,
    sortByDate = false
  ): { label: string; value: number }[] {
    let entries = [...map.entries()];
    if (sortByDate) {
      entries.sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime());
    } else {
      entries.sort((a, b) => b[1] - a[1]);
    }
    return entries.slice(0, limit).map(([label, value]) => ({ label, value }));
  }
}
