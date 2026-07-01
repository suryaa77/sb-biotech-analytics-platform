import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { formatDisplayDate } from '../../core/utils/date-utils';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-dealer-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    RouterLink,
    MetricCardComponent,
    PageHeaderComponent,
    ReviewContextBannerComponent,
    ChartComponent,
    CurrencyPipe,
    DecimalPipe,
  ],
  templateUrl: './dealer-profile.component.html',
  styleUrl: './dealer-profile.component.scss',
})
export class DealerProfileComponent {
  private readonly route = inject(ActivatedRoute);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly trendEmptyMsg =
    'No transaction timeline available because only one review period exists in this workbook.';

  readonly dealerName = computed(() =>
    decodeURIComponent(this.route.snapshot.paramMap.get('name') ?? '')
  );

  readonly profile = computed(() => this.analytics.dealerProfile(this.dealerName()));

  riskClass(status: string): string {
    if (status === 'High Risk') return 'risk-high';
    if (status === 'Medium Risk') return 'risk-medium';
    return 'risk-low';
  }

  formatDate(iso: string): string {
    return iso ? formatDisplayDate(iso) : 'Not recorded';
  }
}
