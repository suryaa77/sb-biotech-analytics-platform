import { CurrencyPipe, DecimalPipe, NgClass } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-employee-performance',
  standalone: true,
  imports: [
    FormsModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatChipsModule,
    MatIconModule,
    MatPaginatorModule,
    CurrencyPipe,
    DecimalPipe,
    NgClass,
    RouterLink,
    AnalysisFiltersComponent,
    EmptyStateComponent,
  ],
  templateUrl: './employee-performance.component.html',
  styleUrl: './employee-performance.component.scss',
})
export class EmployeePerformanceComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);

  readonly search = signal('');
  readonly statusFilter = signal<'all' | 'above' | 'near' | 'below'>('all');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);

  readonly displayedColumns = [
    'rank',
    'employeeName',
    'totalSales',
    'totalCollections',
    'outstanding',
    'targetAchievement',
    'status',
  ];

  readonly enrichedData = computed(() => {
    const sales = this.store.data().sales;
    return this.analytics.employeePerformance().map((e) => {
      const key = e.employeeCode || e.employeeName;
      const outstanding = sales
        .filter((s) => (s.employeeCode || s.employeeName) === key)
        .reduce((sum, s) => sum + s.outstanding, 0);
      return { ...e, outstanding };
    });
  });

  readonly filteredData = computed(() => {
    let rows = [...this.enrichedData()];
    const q = this.search().toLowerCase();
    if (q) {
      rows = rows.filter(
        (r) =>
          r.employeeName.toLowerCase().includes(q) ||
          r.employeeCode.toLowerCase().includes(q)
      );
    }
    const status = this.statusFilter();
    if (status === 'above') rows = rows.filter((r) => r.targetAchievement >= 100);
    if (status === 'near') rows = rows.filter((r) => r.targetAchievement >= 70 && r.targetAchievement < 100);
    if (status === 'below') rows = rows.filter((r) => r.targetAchievement < 70);
    return rows;
  });

  readonly pagedData = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredData().slice(start, start + this.pageSize());
  });

  rankMedal(rank: number): string {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return String(rank);
  }

  statusLabel(pct: number): string {
    if (pct >= 100) return 'Above Target';
    if (pct >= 70) return 'Near Target';
    return 'Below Target';
  }

  statusClass(pct: number): string {
    if (pct >= 100) return 'status-good';
    if (pct >= 70) return 'status-warn';
    return 'status-bad';
  }

  onPage(e: PageEvent): void {
    this.pageIndex.set(e.pageIndex);
    this.pageSize.set(e.pageSize);
  }
}
