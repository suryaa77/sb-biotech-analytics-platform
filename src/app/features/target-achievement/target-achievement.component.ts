import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { ReviewContextService } from '../../core/services/review-context.service';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';

@Component({
  selector: 'app-target-achievement',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MetricCardComponent,
    ChartComponent,
    EmptyStateComponent,
    ReviewContextBannerComponent,
    CurrencyPipe,
    DecimalPipe,
    RouterLink,
  ],
  templateUrl: './target-achievement.component.html',
  styleUrl: './target-achievement.component.scss',
})
export class TargetAchievementComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly employees = this.analytics.employeePerformance;

  readonly summary = computed(() => {
    const list = this.employees();
    if (!list.length) {
      return { avg: 0, above: 0, near: 0, below: 0, total: 0 };
    }
    const above = list.filter((e) => e.targetAchievement >= 100).length;
    const near = list.filter((e) => e.targetAchievement >= 70 && e.targetAchievement < 100).length;
    const below = list.filter((e) => e.targetAchievement < 70).length;
    const avg = list.reduce((s, e) => s + e.targetAchievement, 0) / list.length;
    return { avg, above, near, below, total: list.length };
  });

  readonly targetChart = computed(() => {
    const emps = this.employees().slice(0, 10);
    return {
      labels: emps.map((e) => e.employeeName || e.employeeCode),
      values: emps.map((e) => e.targetAchievement),
    };
  });

  readonly displayedColumns = ['rank', 'employee', 'sales', 'targetPct', 'status'];

  statusLabel(pct: number): string {
    if (pct >= 100) return 'Achieved';
    if (pct >= 70) return 'On Track';
    return 'Below Target';
  }

  statusClass(pct: number): string {
    if (pct >= 100) return 'achieved';
    if (pct >= 70) return 'on-track';
    return 'below';
  }

  rankMedal(rank: number): string {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return String(rank);
  }
}
