import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { FILE_CATEGORIES } from '../../core/config/file-category.config';
import { DataStoreService } from '../../core/services/data-store.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-processing-summary',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    DatePipe,
    RouterLink,
    EmptyStateComponent,
    MetricCardComponent,
    PageHeaderComponent,
  ],
  templateUrl: './processing-summary.component.html',
  styleUrl: './processing-summary.component.scss',
})
export class ProcessingSummaryComponent {
  readonly store = inject(DataStoreService);
  readonly summary = computed(() => this.store.data().processingSummary);
  readonly hasData = this.store.hasData;

  readonly mappingColumns = ['businessLabel', 'sourceColumn'];

  readonly skippedRows = computed(() => {
    const s = this.summary();
    if (!s) return 0;
    return Math.max(0, s.mergedRowsTotal - s.salesRowsImported);
  });

  readonly importHistory = computed(() => {
    const files = this.store.data().sourceFiles;
    return FILE_CATEGORIES.map((c) => ({
      category: c.category,
      label: c.label,
      fileName: files[c.category] ?? '',
    }));
  });
}
