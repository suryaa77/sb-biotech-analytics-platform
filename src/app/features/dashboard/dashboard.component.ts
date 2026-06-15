import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { FilterUiService } from '../../core/services/filter-ui.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
    MetricCardComponent,
    ChartComponent,
    EmptyStateComponent,
    AnalysisFiltersComponent,
    RouterLink,
    CurrencyPipe,
    DecimalPipe,
    DealerLabelPipe,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly filters = inject(FilterUiService);
  readonly metrics = this.analytics.metrics;

  readonly employeeTableColumns = ['rank', 'employee', 'sales'];

  readonly avgTargetAchievement = computed(() => {
    const emps = this.analytics.employeePerformance();
    if (!emps.length) return 0;
    return emps.reduce((s, e) => s + e.targetAchievement, 0) / emps.length;
  });

  readonly salesByEmployee = computed(() =>
    this.filterChartItems(this.metrics().salesByEmployee)
  );

  readonly salesByDealer = computed(() =>
    this.filterChartItems(this.metrics().salesByDealer).slice(0, 8)
  );

  readonly salesTrend = computed(() => this.filterChartItems(this.metrics().dailySalesTrend));
  readonly collectionsTrend = computed(() =>
    this.filterChartItems(this.metrics().collectionsTrend)
  );

  readonly topEmployees = computed(() => this.analytics.employeePerformance().slice(0, 5));
  readonly topEmployeesTable = computed(() => this.analytics.employeePerformance().slice(0, 8));

  readonly highRiskDealers = computed(() => this.analytics.highRiskDealers().slice(0, 5));

  readonly collectionPriorities = computed(() =>
    this.analytics
      .dealerPerformance()
      .filter((d) => d.outstandingAmount > 0)
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount)
      .slice(0, 5)
  );

  readonly managementAlerts = computed(() => {
    const m = this.metrics();
    const alerts: { text: string; icon: string; type: 'warn' | 'danger' | 'success' }[] = [];
    const highRisk = this.analytics.highRiskDealers();
    const avgTarget = this.avgTargetAchievement();

    if (m.totalSales > 0 && m.outstandingAmount / m.totalSales > 0.35) {
      alerts.push({
        text: 'Outstanding exceeds target threshold',
        icon: 'warning',
        type: 'warn',
      });
    }

    if (m.totalSales > 0 && m.totalCollections / m.totalSales < 0.8) {
      alerts.push({
        text: 'Collection efficiency below expected',
        icon: 'payments',
        type: 'warn',
      });
    }

    if (avgTarget < 80 && avgTarget > 0) {
      alerts.push({
        text: 'Target achievement below 80%',
        icon: 'flag',
        type: 'danger',
      });
    }

    const collTrend = this.collectionsTrend();
    if (collTrend.length >= 4) {
      const mid = Math.floor(collTrend.length / 2);
      const first = collTrend.slice(0, mid).reduce((s, d) => s + d.value, 0);
      const second = collTrend.slice(mid).reduce((s, d) => s + d.value, 0);
      if (second > first) {
        alerts.push({ text: 'Collections improving', icon: 'trending_up', type: 'success' });
      }
    }

    if (!highRisk.length) {
      alerts.push({ text: 'No high-risk dealers', icon: 'verified', type: 'success' });
    } else {
      alerts.push({
        text: `${highRisk.length} dealer(s) over 90 days outstanding`,
        icon: 'error',
        type: 'danger',
      });
    }

    return alerts.slice(0, 5);
  });

  rankMedal(rank: number): string {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return String(rank);
  }

  chartLabels(items: { label: string; value: number }[]): string[] {
    return items.map((d) => d.label);
  }

  chartValues(items: { label: string; value: number }[]): number[] {
    return items.map((d) => d.value);
  }

  trendText(items: { label: string; value: number }[]): { text: string; up: boolean } | null {
    if (items.length < 4) return null;
    const mid = Math.floor(items.length / 2);
    const first = items.slice(0, mid).reduce((s, d) => s + d.value, 0);
    const second = items.slice(mid).reduce((s, d) => s + d.value, 0);
    if (first === 0) return null;
    const pct = ((second - first) / first) * 100;
    return {
      text: `${pct >= 0 ? '↑' : '↓'} ${Math.abs(pct).toFixed(0)}% vs earlier period`,
      up: pct >= 0,
    };
  }

  private filterChartItems(items: { label: string; value: number }[]) {
    const emp = this.filters.employee();
    const dealer = this.filters.dealer();
    let filtered = [...items];
    if (emp !== 'all') filtered = filtered.filter((i) => i.label === emp);
    if (dealer !== 'all') filtered = filtered.filter((i) => i.label === dealer);
    return filtered.sort((a, b) => b.value - a.value);
  }
}
