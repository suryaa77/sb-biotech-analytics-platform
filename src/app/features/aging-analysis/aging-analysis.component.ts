import { CurrencyPipe, NgClass } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-aging-analysis',
  standalone: true,
  imports: [
    MatCardModule,
    MatTableModule,
    MatIconModule,
    CurrencyPipe,
    ChartComponent,
    EmptyStateComponent,
    NgClass,
    MatTooltipModule,
    AnalysisFiltersComponent,
    DealerLabelPipe,
  ],
  templateUrl: './aging-analysis.component.html',
  styleUrl: './aging-analysis.component.scss',
})
export class AgingAnalysisComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly buckets = this.analytics.agingBuckets;
  readonly highRisk = this.analytics.highRiskDealers;

  readonly bucketColors = ['#059669', '#eab308', '#f97316', '#dc2626'];

  readonly priorityRows = computed(() => {
    const aging = this.store.data().aging;
    return [...aging]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 15)
      .map((r) => ({
        dealer: r.dealerName,
        outstanding: r.amount,
        days: r.daysOutstanding,
        priority: r.daysOutstanding > 90 ? 'Critical' : r.daysOutstanding > 60 ? 'High' : r.daysOutstanding > 30 ? 'Medium' : 'Low',
      }));
  });

  readonly priorityColumns = ['dealer', 'outstanding', 'days', 'priority'];

  bucketClass(label: string): string {
    if (label.includes('90')) return 'bucket-red';
    if (label.includes('61')) return 'bucket-orange';
    if (label.includes('31')) return 'bucket-yellow';
    return 'bucket-green';
  }

  chartLabels(items: { label: string; amount: number }[]): string[] {
    return items.map((b) => b.label);
  }

  chartAmounts(items: { label: string; amount: number }[]): number[] {
    return items.map((b) => b.amount);
  }

  priorityClass(p: string): string {
    if (p === 'Critical') return 'pri-critical';
    if (p === 'High') return 'pri-high';
    if (p === 'Medium') return 'pri-medium';
    return 'pri-low';
  }
}
