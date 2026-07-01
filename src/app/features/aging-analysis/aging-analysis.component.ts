import { CurrencyPipe, DecimalPipe, NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { AgingAnalyticsService } from '../../core/services/aging-analytics.service';
import { AgingReviewService } from '../../core/services/aging-review.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-aging-analysis',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatButtonModule,
    MatCardModule,
    MatTableModule,
    MatIconModule,
    CurrencyPipe,
    DecimalPipe,
    ChartComponent,
    EmptyStateComponent,
    NgClass,
    MatTooltipModule,
    RouterLink,
    ReviewContextBannerComponent,
    DealerLabelPipe,
  ],
  templateUrl: './aging-analysis.component.html',
  styleUrl: './aging-analysis.component.scss',
})
export class AgingAnalysisComponent {
  readonly analytics = inject(AgingAnalyticsService);
  readonly reviewSvc = inject(AgingReviewService);
  readonly review = inject(ReviewContextService);

  readonly buckets = this.analytics.buckets;
  readonly charts = this.analytics.charts;
  readonly kpis = this.analytics.kpis;
  readonly executiveSummary = this.analytics.executiveSummary;
  readonly dealerRiskMatrix = this.analytics.dealerRiskMatrix;
  readonly totals = this.analytics.totals;
  readonly recommendations = this.analytics.recommendations;
  readonly recoveryTable = this.analytics.recoveryTable;
  readonly highRisk = this.analytics.highRiskDealers;

  readonly bucketColors = ['#059669', '#eab308', '#f97316', '#dc2626'];
  readonly recoveryColumns = ['dealer', 'employee', 'amount', 'days', 'priority'];

  readonly bucketChart = computed(() => this.charts().bucketDistribution);

  priorityClass(p: string): string {
    if (p === 'Critical') return 'pri-critical';
    if (p === 'High') return 'pri-high';
    if (p === 'Medium') return 'pri-medium';
    return 'pri-low';
  }

  bucketClass(label: string): string {
    if (label.includes('90')) return 'bucket-red';
    if (label.includes('61')) return 'bucket-orange';
    if (label.includes('31')) return 'bucket-yellow';
    return 'bucket-green';
  }
}
