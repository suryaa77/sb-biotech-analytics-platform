import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

const RANK_MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
    MetricCardComponent,
    ChartComponent,
    EmptyStateComponent,
    ReviewContextBannerComponent,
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
  readonly review = inject(ReviewContextService);

  readonly employeeTableColumns = ['rank', 'employee', 'sales', 'target'];
  readonly trendEmptyMsg =
    'No monthly trend available because this workbook contains only one review period.';
  readonly chartEmptyMsg = 'No data available for this metric in the uploaded workbook.';

  readonly snapshot = this.analytics.snapshot;
  readonly metrics = this.analytics.metrics;
  readonly charts = this.analytics.charts;
  readonly salesTrendMeta = this.analytics.salesTrendMeta;

  readonly avgTargetAchievement = computed(() => {
    const emps = this.snapshot().employees;
    if (!emps.length) return 0;
    return emps.reduce((s, e) => s + e.targetAchievement, 0) / emps.length;
  });

  readonly collectionEfficiency = computed(() => {
    const m = this.metrics();
    return m.totalSales > 0 ? (m.totalCollections / m.totalSales) * 100 : 0;
  });

  readonly topEmployees = computed(() => this.snapshot().employees.slice(0, 5));
  readonly topEmployeesTable = computed(() => this.snapshot().employees.slice(0, 6));
  readonly collectionPriorities = this.analytics.collectionPriorities;

  readonly managementAlerts = computed(() => {
    const m = this.metrics();
    const avgTarget = this.avgTargetAchievement();
    const alerts: { text: string; icon: string; type: 'warn' | 'danger' | 'success' }[] = [];

    if (m.totalSales > 0 && m.outstandingAmount / m.totalSales > 0.35) {
      alerts.push({ text: 'Outstanding exceeds 35% of sales', icon: 'warning', type: 'warn' });
    }
    if (m.totalSales > 0 && m.totalCollections / m.totalSales < 0.8) {
      alerts.push({ text: 'Collection efficiency below 80%', icon: 'payments', type: 'warn' });
    } else if (m.totalSales > 0) {
      alerts.push({ text: 'Collection efficiency on track', icon: 'verified', type: 'success' });
    }
    if (avgTarget >= 100) {
      alerts.push({ text: 'Team target achieved', icon: 'emoji_events', type: 'success' });
    } else if (avgTarget > 0 && avgTarget < 80) {
      alerts.push({ text: 'Target achievement below 80%', icon: 'flag', type: 'danger' });
    }
    if (!alerts.length) {
      alerts.push({ text: 'Performance within expected range', icon: 'check_circle', type: 'success' });
    }
    return alerts.slice(0, 4);
  });

  rankMedal(rank: number): string {
    return RANK_MEDALS[rank] ?? String(rank);
  }
}
