import { Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AnalyticsService } from '../../core/services/analytics.service';
import { AiAssistantService } from '../../core/services/ai-assistant.service';
import { DataStoreService } from '../../core/services/data-store.service';

@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
  ],
  templateUrl: './insights.component.html',
  styleUrl: './insights.component.scss',
})
export class InsightsComponent {
  private readonly ai = inject(AiAssistantService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);

  readonly question = signal('');
  readonly answer = signal('');

  readonly executiveSummary = computed(() => {
    const m = this.analytics.metrics();
    const employees = this.analytics.employeePerformance();
    const dealers = this.analytics.dealerPerformance();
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

    const top5 = [...dealers].sort((a, b) => b.totalSales - a.totalSales).slice(0, 5);
    const top5Sales = top5.reduce((s, d) => s + d.totalSales, 0);
    if (m.totalSales > 0 && top5.length) {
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
    const m = this.analytics.metrics();
    const alerts: { text: string; icon: string; severity: string }[] = [];
    const highRisk = this.analytics.highRiskDealers();

    if (m.outstandingAmount > 0 && m.totalSales > 0) {
      const pct = ((m.outstandingAmount / m.totalSales) * 100).toFixed(0);
      alerts.push({
        text: `Outstanding increased to ${this.formatCurrency(m.outstandingAmount)} (${pct}% of sales).`,
        icon: 'trending_up',
        severity: 'warn',
      });
    }

    if (highRisk.length) {
      alerts.push({
        text: `${highRisk.length} dealer${highRisk.length > 1 ? 's' : ''} crossed 90 days aging threshold.`,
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

    const topEmp = this.analytics.employeePerformance()[0];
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
    const m = this.analytics.metrics();
    const summary = this.store.data().processingSummary;
    const cards = [
      { icon: 'emoji_events', title: 'Top Employee', value: m.topEmployee, color: '#ca8a04' },
      { icon: 'store', title: 'Top Dealer', value: m.topDealer, color: '#7c3aed' },
      {
        icon: 'payments',
        title: 'Total Collections',
        value: this.formatCurrency(m.totalCollections),
        color: '#059669',
      },
      {
        icon: 'account_balance_wallet',
        title: 'Highest Outstanding',
        value: this.formatCurrency(m.outstandingAmount),
        color: '#d97706',
      },
    ];
    if (summary?.warnings.length) {
      cards.push({
        icon: 'warning',
        title: 'Collection Risk Alert',
        value: summary.warnings[0].slice(0, 80) + '…',
        color: '#dc2626',
      });
    }
    return cards;
  });

  readonly managementInsights = computed(() => {
    const m = this.analytics.metrics();
    const insights: string[] = [];
    if (m.totalSales > 0) {
      const rate = ((m.totalCollections / m.totalSales) * 100).toFixed(0);
      insights.push(`Collection efficiency is at ${rate}% of total sales for the loaded period.`);
    }
    if (m.outstandingAmount > 0) {
      insights.push(
        `Outstanding receivables stand at ${this.formatCurrency(m.outstandingAmount)} across ${m.dealerCount} dealers.`
      );
    }
    insights.push(`${m.employeeCount} employees are actively contributing to sales performance.`);
    const trend = m.dailySalesTrend;
    if (trend.length >= 4) {
      const mid = Math.floor(trend.length / 2);
      const first = trend.slice(0, mid).reduce((s, d) => s + d.value, 0);
      const second = trend.slice(mid).reduce((s, d) => s + d.value, 0);
      if (first > 0) {
        const pct = ((second - first) / first) * 100;
        insights.push(
          `Sales ${pct >= 0 ? 'increased' : 'decreased'} by ${Math.abs(pct).toFixed(0)}% in the latter half of the period.`
        );
      }
    }
    return insights;
  });

  ask(): void {
    const q = this.question().trim();
    if (!q) return;
    this.answer.set(this.ai.ask(q));
    this.question.set('');
  }

  formatContent(text: string): SafeHtml {
    const html = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  private formatCurrency(n: number): string {
    if (n >= 100000) return `₹${(n / 100000).toFixed(2)} L`;
    return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  }
}
