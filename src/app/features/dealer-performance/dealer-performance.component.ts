import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-dealer-performance',
  standalone: true,
  imports: [
    FormsModule,
    MatTableModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    CurrencyPipe,
    RouterLink,
    MatTooltipModule,
    AnalysisFiltersComponent,
    DealerLabelPipe,
    EmptyStateComponent,
  ],
  templateUrl: './dealer-performance.component.html',
  styleUrl: './dealer-performance.component.scss',
})
export class DealerPerformanceComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);

  readonly search = signal('');

  readonly displayedColumns = [
    'dealerName',
    'totalSales',
    'totalCollections',
    'outstandingAmount',
    'lastTransaction',
    'riskStatus',
  ];

  readonly enrichedDealers = computed(() => {
    const sales = this.store.data().sales;
    return this.analytics.dealerPerformance().map((d) => {
      const dealerRows = sales.filter((s) => s.dealerName === d.dealerName);
      const lastDate = dealerRows.map((s) => s.date).sort().pop() ?? '—';
      const risk =
        d.outstandingAmount > 100000
          ? 'High Risk'
          : d.outstandingAmount > 30000
            ? 'Medium Risk'
            : 'Low Risk';
      return { ...d, lastTransaction: lastDate, riskStatus: risk };
    });
  });

  readonly filteredData = computed(() => {
    const q = this.search().toLowerCase();
    let rows = [...this.enrichedDealers()];
    if (q) rows = rows.filter((r) => r.dealerName.toLowerCase().includes(q));
    return rows;
  });

  readonly topDealers = computed(() =>
    [...this.enrichedDealers()].sort((a, b) => b.totalSales - a.totalSales).slice(0, 5)
  );
  readonly highRisk = computed(() =>
    [...this.enrichedDealers()]
      .filter((d) => d.riskStatus === 'High Risk')
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount)
      .slice(0, 5)
  );

  readonly highOutstanding = computed(() =>
    [...this.enrichedDealers()]
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount)
      .slice(0, 5)
  );

  readonly bestCollection = computed(() =>
    [...this.enrichedDealers()]
      .sort((a, b) => b.totalCollections - a.totalCollections)
      .slice(0, 5)
  );
  readonly lowPerforming = computed(() =>
    [...this.enrichedDealers()].sort((a, b) => a.totalSales - b.totalSales).slice(0, 5)
  );

  riskClass(status: string): string {
    if (status === 'High Risk') return 'risk-high';
    if (status === 'Medium Risk') return 'risk-medium';
    return 'risk-low';
  }
}
