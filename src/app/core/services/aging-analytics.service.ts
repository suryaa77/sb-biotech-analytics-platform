import { Injectable, computed, inject } from '@angular/core';
import { buildAgingAnalytics } from '../analytics/build-aging-analytics';
import { AgingReviewService } from './aging-review.service';
import { DataStoreService } from './data-store.service';

@Injectable({ providedIn: 'root' })
export class AgingAnalyticsService {
  private readonly store = inject(DataStoreService);
  private readonly review = inject(AgingReviewService);

  readonly snapshot = computed(() => {
    const data = this.store.data();
    return buildAgingAnalytics(data.aging, data.sales, this.review.dealerMappingsForAnalytics());
  });

  readonly buckets = computed(() => this.snapshot().buckets);
  readonly charts = computed(() => this.snapshot().charts);
  readonly kpis = computed(() => this.snapshot().kpis);
  readonly executiveSummary = computed(() => this.snapshot().executiveSummary);
  readonly recommendations = computed(() => this.snapshot().recommendations);
  readonly recoveryTable = computed(() => this.snapshot().recoveryTable);
  readonly highRiskDealers = computed(() => this.snapshot().highRiskDealers);
  readonly dealerRiskMatrix = computed(() => this.snapshot().dealerRiskMatrix);
  readonly totals = computed(() => this.snapshot().totals);
}
