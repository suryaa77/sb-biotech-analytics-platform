import { Injectable } from '@angular/core';
import { AppData } from '../models/data.models';
import { AnalyticsService } from './analytics.service';
import { DataStoreService } from './data-store.service';

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

@Injectable({ providedIn: 'root' })
export class AiAssistantService {
  constructor(
    private readonly store: DataStoreService,
    private readonly analytics: AnalyticsService
  ) {}

  ask(question: string): string {
    const q = question.toLowerCase().trim();
    const data = this.store.data();

    if (!data.sales.length) {
      return 'Please upload an Excel file first so I can analyze your data.';
    }

    const metrics = this.analytics.metrics();
    const employees = this.analytics.employeePerformance();
    const dealers = this.analytics.dealerPerformance();
    const aging = this.analytics.agingBuckets();
    const stock = this.analytics.stockInsights();

    if (this.matches(q, ['highest sales', 'top employee', 'best employee', 'most sales employee'])) {
      const top = employees[0];
      return top
        ? `**${top.employeeName}** (${top.employeeCode}) achieved the highest sales with **₹${this.fmt(top.totalSales)}**.`
        : 'No employee sales data found.';
    }

    if (this.matches(q, ['highest outstanding', 'most outstanding', 'top outstanding dealer'])) {
      const top = [...dealers].sort((a, b) => b.outstandingAmount - a.outstandingAmount)[0];
      return top
        ? `**${top.dealerName}** has the highest outstanding amount of **₹${this.fmt(top.outstandingAmount)}**.`
        : 'No outstanding data found.';
    }

    if (this.matches(q, ['90 days', 'older than 90', 'over 90'])) {
      const highRisk = this.analytics.highRiskDealers();
      if (!highRisk.length) {
        return 'No dealers with receivables older than 90 days were found.';
      }
      const list = highRisk
        .slice(0, 5)
        .map((d) => `- ${d.dealerName}: ₹${this.fmt(d.amount)}`)
        .join('\n');
      return `Dealers with stock/receivables older than 90 days:\n${list}`;
    }

    if (this.matches(q, ['needs attention', 'underperform', 'low performance', 'attention this month'])) {
      const low = employees
        .filter((e) => e.targetAchievement < 70)
        .sort((a, b) => a.targetAchievement - b.targetAchievement)
        .slice(0, 3);
      if (!low.length) {
        return 'All employees are performing above 70% of their targets. Great job!';
      }
      const list = low
        .map(
          (e) =>
            `- **${e.employeeName}**: ${e.targetAchievement.toFixed(1)}% target achievement (₹${this.fmt(e.totalSales)} sales)`
        )
        .join('\n');
      return `Employees who may need attention:\n${list}`;
    }

    if (this.matches(q, ['most sales area', 'top area', 'best area', 'area generated'])) {
      const areaMap = new Map<string, number>();
      for (const row of data.sales) {
        const area = row.area || 'Unknown';
        areaMap.set(area, (areaMap.get(area) ?? 0) + row.sales);
      }
      const top = [...areaMap.entries()].sort((a, b) => b[1] - a[1])[0];
      return top
        ? `**${top[0]}** generated the most sales with **₹${this.fmt(top[1])}**.`
        : 'No area data found in the uploaded file.';
    }

    if (this.matches(q, ['total sales', 'how much sales'])) {
      return `Total sales across all records: **₹${this.fmt(metrics.totalSales)}**.`;
    }

    if (this.matches(q, ['total collection', 'how much collected'])) {
      return `Total collections: **₹${this.fmt(metrics.totalCollections)}**.`;
    }

    if (this.matches(q, ['outstanding', 'pending', 'due amount'])) {
      return `Total outstanding amount: **₹${this.fmt(metrics.outstandingAmount)}**.`;
    }

    if (this.matches(q, ['top dealer', 'best dealer', 'highest dealer'])) {
      return `**${metrics.topDealer}** is the top dealer by sales volume.`;
    }

    if (this.matches(q, ['aging', 'receivable'])) {
      const summary = aging
        .map((b) => `- ${b.label}: ₹${this.fmt(b.amount)} (${b.count} invoices)`)
        .join('\n');
      return `Aging summary:\n${summary}`;
    }

    if (this.matches(q, ['dead stock', 'slow moving', 'fast moving', 'stock'])) {
      const { dead, slow, fast } = stock;
      return [
        `**Dead Stock** (${dead.length} items): ${dead.map((s) => s.product).join(', ') || 'None'}`,
        `**Slow Moving** (${slow.length}): ${slow.map((s) => s.product).join(', ') || 'None'}`,
        `**Fast Moving** (${fast.length}): ${fast.map((s) => s.product).join(', ') || 'None'}`,
      ].join('\n');
    }

    if (this.matches(q, ['how many dealer', 'dealer count'])) {
      return `There are **${metrics.dealerCount}** dealers in the uploaded data.`;
    }

    if (this.matches(q, ['how many employee', 'employee count'])) {
      return `There are **${metrics.employeeCount}** employees in the uploaded data.`;
    }

    return this.helpText();
  }

  private matches(q: string, keywords: string[]): boolean {
    return keywords.some((k) => q.includes(k));
  }

  private fmt(n: number): string {
    return n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  private helpText(): string {
    return `I can answer questions about your uploaded data. Try asking:

- Which employee achieved the highest sales?
- Which dealer has the highest outstanding amount?
- Show dealers with stock older than 90 days
- Which employee needs attention this month?
- Which area generated the most sales?
- What is the total sales / collections / outstanding?
- Show aging analysis summary
- Show dead stock / slow moving / fast moving products`;
  }
}
