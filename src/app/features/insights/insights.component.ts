import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';

function formatCurrency(n: number): string {
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

@Component({
  selector: 'app-insights',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatIconModule,
    EmptyStateComponent,
    ReviewContextBannerComponent,
  ],
  templateUrl: './insights.component.html',
  styleUrl: './insights.component.scss',
})
export class InsightsComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly executiveSummary = computed(() => {
    const { metrics: m, employees, dealers } = this.analytics.snapshot();
    const cards: { icon: string; title: string; value: string; tone: string }[] = [];

    const topEmp = employees[0];
    if (topEmp && m.totalSales > 0) {
      const pct = ((topEmp.totalSales / m.totalSales) * 100).toFixed(1);
      cards.push({
        icon: 'emoji_events',
        title: 'Top Employee Contribution',
        value: `${topEmp.employeeName || topEmp.employeeCode} contributed ${pct}% of sales`,
        tone: 'primary',
      });
    }

    if (m.totalSales > 0) {
      const collPct = ((m.totalCollections / m.totalSales) * 100).toFixed(1);
      cards.push({
        icon: 'payments',
        title: 'Collections vs Sales',
        value: `Collections represent ${collPct}% of total sales`,
        tone: 'success',
      });
    }

    if (m.totalSales > 0 && m.outstandingAmount > 0) {
      const outPct = ((m.outstandingAmount / m.totalSales) * 100).toFixed(1);
      cards.push({
        icon: 'account_balance_wallet',
        title: 'Outstanding Exposure',
        value: `Outstanding balance equals ${outPct}% of revenue`,
        tone: 'warning',
      });
    }

    const top5Sales = dealers.slice(0, 5).reduce((s, d) => s + d.totalSales, 0);
    if (m.totalSales > 0 && dealers.length >= 5) {
      const dealerPct = ((top5Sales / m.totalSales) * 100).toFixed(1);
      cards.push({
        icon: 'store',
        title: 'Dealer Concentration',
        value: `Top 5 dealers contribute ${dealerPct}% of sales`,
        tone: 'accent',
      });
    }

    return cards;
  });

  readonly managementAlerts = computed(() => {
    const { metrics: m, employees, dealers } = this.analytics.snapshot();
    const alerts: { text: string; icon: string; severity: string }[] = [];

    if (m.outstandingAmount > 0 && m.totalSales > 0) {
      const pct = ((m.outstandingAmount / m.totalSales) * 100).toFixed(0);
      alerts.push({
        text: `Outstanding receivables total ${formatCurrency(m.outstandingAmount)} (${pct}% of sales).`,
        icon: 'account_balance_wallet',
        severity: 'warn',
      });
    }

    const highOutstanding = dealers.filter((d) => d.outstandingAmount > 100000);
    if (highOutstanding.length) {
      alerts.push({
        text: `${highOutstanding.length} dealer${highOutstanding.length > 1 ? 's have' : ' has'} outstanding above Rs 1,00,000.`,
        icon: 'warning',
        severity: 'danger',
      });
    }

    if (m.totalSales > 0) {
      const collRate = (m.totalCollections / m.totalSales) * 100;
      if (collRate < 80) {
        alerts.push({
          text: `Collections are below target at ${collRate.toFixed(0)}% of sales.`,
          icon: 'payments',
          severity: 'warn',
        });
      }
    }

    const topEmp = employees[0];
    if (topEmp && topEmp.targetAchievement >= 100) {
      alerts.push({
        text: `${topEmp.employeeName || topEmp.employeeCode} achieved ${topEmp.targetAchievement.toFixed(0)}% target.`,
        icon: 'emoji_events',
        severity: 'success',
      });
    }

    if (!alerts.length) {
      alerts.push({
        text: 'All key metrics are within expected ranges for the current period.',
        icon: 'check_circle',
        severity: 'success',
      });
    }

    return alerts;
  });

  readonly insightCards = computed(() => {
    const { metrics: m, employees, dealers } = this.analytics.snapshot();
    const cards: { icon: string; title: string; value: string; color: string }[] = [];

    const topEmp = employees[0];
    if (topEmp) {
      cards.push({
        icon: 'emoji_events',
        title: 'Top Employee',
        value: topEmp.employeeName || topEmp.employeeCode,
        color: '#ca8a04',
      });
    }

    const topDealer = dealers[0];
    if (topDealer) {
      cards.push({
        icon: 'store',
        title: 'Top Dealer',
        value: topDealer.dealerName,
        color: '#7c3aed',
      });
    }

    if (m.totalCollections > 0) {
      cards.push({
        icon: 'payments',
        title: 'Total Collections',
        value: formatCurrency(m.totalCollections),
        color: '#059669',
      });
    }

    if (m.outstandingAmount > 0) {
      cards.push({
        icon: 'account_balance_wallet',
        title: 'Outstanding',
        value: formatCurrency(m.outstandingAmount),
        color: '#d97706',
      });
    }

    return cards;
  });

  readonly managementInsights = computed(() => {
    const { metrics: m, employees } = this.analytics.snapshot();
    const ctx = this.review.context();
    const insights: string[] = [];

    if (ctx.quarterLabel && ctx.quarterLabel !== '—') {
      insights.push(
        `This review covers ${ctx.quarterLabel} (${ctx.reviewPeriodLabel}) based on workbook data.`
      );
    }

    if (m.totalSales > 0) {
      const rate = ((m.totalCollections / m.totalSales) * 100).toFixed(0);
      insights.push(`Collection efficiency is ${rate}% of total sales for the review period.`);
    }

    if (m.outstandingAmount > 0) {
      insights.push(
        `Outstanding receivables total ${formatCurrency(m.outstandingAmount)} across ${m.dealerCount} dealers.`
      );
    }

    const aboveTarget = employees.filter((e) => e.targetAchievement >= 100).length;
    if (employees.length) {
      insights.push(
        `${aboveTarget} of ${employees.length} employees achieved their sales target for this period.`
      );
    }

    const trend = m.dailySalesTrend;
    if (trend.length >= 2) {
      const first = trend[0]?.value ?? 0;
      const last = trend[trend.length - 1]?.value ?? 0;
      if (first > 0) {
        const pct = ((last - first) / first) * 100;
        insights.push(
          `Sales ${pct >= 0 ? 'grew' : 'declined'} by ${Math.abs(pct).toFixed(0)}% from ${trend[0].label} to ${trend[trend.length - 1].label}.`
        );
      }
    }

    return insights;
  });
}
