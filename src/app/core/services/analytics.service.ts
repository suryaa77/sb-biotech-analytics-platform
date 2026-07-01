import { Injectable, computed, effect } from '@angular/core';
import {
  AnalyticsSnapshot,
  buildAnalyticsSnapshot,
  buildDealerProfileView,
  buildEmployeeProfileView,
} from '../analytics/build-analytics-snapshot';
import { DataStoreService } from './data-store.service';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  /** Single cached analytics build per workbook — all views read from here. */
  readonly snapshot = computed(() => buildAnalyticsSnapshot(this.store.data()));

  readonly metrics = computed(() => this.snapshot().metrics);
  readonly employeePerformance = computed(() => this.snapshot().employees);
  readonly dealerPerformance = computed(() => this.snapshot().dealers);
  readonly agingBuckets = computed(() => this.snapshot().agingBuckets);
  readonly highRiskDealers = computed(() => this.snapshot().highRiskDealers);
  readonly stockInsights = computed(() => this.snapshot().stockInsights);
  readonly charts = computed(() => this.snapshot().charts);
  readonly collectionPriorities = computed(() => this.snapshot().collectionPriorities);
  readonly salesTrendMeta = computed(() => this.snapshot().salesTrendMeta);

  private employeeProfileCache: { token: unknown; key: string; view: ReturnType<typeof buildEmployeeProfileView> } | null =
    null;
  private dealerProfileCache: { token: unknown; key: string; view: ReturnType<typeof buildDealerProfileView> } | null =
    null;

  constructor(private readonly store: DataStoreService) {
    effect(() => {
      this.store.data();
      this.employeeProfileCache = null;
      this.dealerProfileCache = null;
    });
  }

  employeeProfile(employeeKey: string) {
    const data = this.store.data();
    const token = data.sales;
    if (this.employeeProfileCache?.token === token && this.employeeProfileCache.key === employeeKey) {
      return this.employeeProfileCache.view;
    }
    const view = buildEmployeeProfileView(this.snapshot(), employeeKey, data.sales);
    this.employeeProfileCache = { token, key: employeeKey, view };
    return view;
  }

  dealerProfile(dealerName: string) {
    const data = this.store.data();
    const token = data.sales;
    if (this.dealerProfileCache?.token === token && this.dealerProfileCache.key === dealerName) {
      return this.dealerProfileCache.view;
    }
    const view = buildDealerProfileView(this.snapshot(), dealerName, data.sales);
    this.dealerProfileCache = { token, key: dealerName, view };
    return view;
  }
}

export type { AnalyticsSnapshot };
