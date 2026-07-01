import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-collections',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MetricCardComponent,
    ChartComponent,
    EmptyStateComponent,
    AnalysisFiltersComponent,
    CurrencyPipe,
    DecimalPipe,
    DealerLabelPipe,
  ],
  templateUrl: './collections.component.html',
  styleUrl: './collections.component.scss',
})
export class CollectionsComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly metrics = this.analytics.metrics;

  readonly collectionInsights = computed(() => {
    const snap = this.analytics.snapshot();
    const m = snap.metrics;
    const trend = m.collectionsTrend;
    const bestDay = trend.length ? [...trend].sort((a, b) => b.value - a.value)[0] : undefined;
    let topCollector = snap.dealers[0];
    for (const d of snap.dealers) {
      if (!topCollector || d.totalCollections > topCollector.totalCollections) topCollector = d;
    }
    const rate = m.totalSales ? (m.totalCollections / m.totalSales) * 100 : 0;

    return {
      collectionRate: rate,
      bestDay: bestDay?.label ?? '—',
      bestDayAmount: bestDay?.value ?? 0,
      topDealer: topCollector?.dealerName ?? '—',
      topDealerAmount: topCollector?.totalCollections ?? 0,
      outstanding: m.outstandingAmount,
      efficiency: rate >= 80 ? 'On Track' : rate >= 50 ? 'Needs Attention' : 'Below Target',
    };
  });

  readonly collectionsChart = computed(() => this.analytics.charts().collectionsTrend);

  readonly collectionRate = computed(() => this.collectionInsights().collectionRate);
}
