import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { formatDisplayDate } from '../../core/utils/date-utils';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-employee-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
    RouterLink,
    DecimalPipe,
    CurrencyPipe,
    ChartComponent,
    MetricCardComponent,
    PageHeaderComponent,
    ReviewContextBannerComponent,
    DealerLabelPipe,
  ],
  templateUrl: './employee-profile.component.html',
  styleUrl: './employee-profile.component.scss',
})
export class EmployeeProfileComponent {
  private readonly route = inject(ActivatedRoute);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly trendEmptyMsg =
    'No historical trend available because this workbook contains only one review period.';
  readonly dealerTableColumns = ['dealer', 'sales', 'collections', 'outstanding', 'share'];

  readonly employeeKey = computed(() =>
    decodeURIComponent(this.route.snapshot.paramMap.get('id') ?? '')
  );

  readonly profile = computed(() => this.analytics.employeeProfile(this.employeeKey()));

  readonly remarks = computed(() => {
    const p = this.profile();
    if (!p) return [];
    const emp = p.employee;
    const lines: string[] = [];
    if (emp.targetAchievement >= 100) lines.push('Target achieved for the review period.');
    else if (emp.targetAchievement >= 70) lines.push('On track to achieve target.');
    else lines.push('Below target — requires management attention.');
    if (emp.totalSales > 0) {
      lines.push(`Collection efficiency at ${p.collectionEfficiency.toFixed(0)}% of sales.`);
    }
    lines.push(`Contributes ${p.salesContribution.toFixed(1)}% of team sales.`);
    if (p.dealerCount) {
      lines.push(`Manages ${p.dealerCount} dealer account${p.dealerCount > 1 ? 's' : ''}.`);
    }
    return lines;
  });

  formatDate(iso: string): string {
    return formatDisplayDate(iso);
  }
}
