import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-stock-position',
  standalone: true,
  imports: [
    FormsModule,
    MatCardModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    AnalysisFiltersComponent,
    EmptyStateComponent,
  ],
  templateUrl: './stock-position.component.html',
  styleUrl: './stock-position.component.scss',
})
export class StockPositionComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly insights = this.analytics.stockInsights;

  readonly search = signal('');

  readonly displayedColumns = [
    'product',
    'openingStock',
    'receivedStock',
    'soldStock',
    'closingStock',
  ];

  readonly filteredStock = computed(() => {
    const q = this.search().toLowerCase();
    const stock = this.store.data().stock;
    if (!q) return stock;
    return stock.filter((s) => s.product.toLowerCase().includes(q));
  });
}
