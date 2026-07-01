import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { debouncedSignal } from '../../core/utils/signal.utils';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { DealerLabelPipe } from '../../shared/pipes/dealer-label.pipe';

@Component({
  selector: 'app-dealer-performance',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    MatTableModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatPaginatorModule,
    CurrencyPipe,
    RouterLink,
    MatTooltipModule,
    DealerLabelPipe,
    EmptyStateComponent,
    ReviewContextBannerComponent,
    DecimalPipe,
  ],
  templateUrl: './dealer-performance.component.html',
  styleUrl: './dealer-performance.component.scss',
})
export class DealerPerformanceComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly search = signal('');
  readonly searchDebounced = debouncedSignal(this.search, 200);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(25);

  readonly displayedColumns = [
    'dealerName',
    'assignedEmployee',
    'totalCollections',
    'outstandingAmount',
    'collectionPct',
    'lastTransaction',
    'riskStatus',
  ];

  readonly filteredData = computed(() => {
    const q = this.searchDebounced().toLowerCase().trim();
    const rows = this.analytics.dealerPerformance();
    if (!q) return rows;
    return rows.filter((r) => r.dealerName.toLowerCase().includes(q));
  });

  readonly pagedData = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredData().slice(start, start + this.pageSize());
  });

  readonly topDealers = computed(() =>
    [...this.analytics.dealerPerformance()]
      .sort((a, b) => b.totalCollections - a.totalCollections)
      .slice(0, 5)
  );

  readonly highOutstanding = computed(() =>
    [...this.analytics.dealerPerformance()]
      .filter((d) => d.outstandingAmount > 0)
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount)
      .slice(0, 5)
  );

  readonly bestCollection = computed(() => this.topDealers());

  riskClass(status: string): string {
    if (status === 'High Risk') return 'risk-high';
    if (status === 'Medium Risk') return 'risk-medium';
    return 'risk-low';
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }
}
