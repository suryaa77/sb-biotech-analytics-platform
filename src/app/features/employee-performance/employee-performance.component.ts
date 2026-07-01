import { CurrencyPipe, DecimalPipe, NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
import { ReviewContextService } from '../../core/services/review-context.service';
import { debouncedSignal } from '../../core/utils/signal.utils';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';

const RANK_MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

@Component({
  selector: 'app-employee-performance',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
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
    EmptyStateComponent,
    ReviewContextBannerComponent,
  ],
  templateUrl: './employee-performance.component.html',
  styleUrl: './employee-performance.component.scss',
})
export class EmployeePerformanceComponent {
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly search = signal('');
  readonly searchDebounced = debouncedSignal(this.search, 200);
  readonly statusFilter = signal<'all' | 'above' | 'near' | 'below'>('all');
  readonly sortColumn = signal<
    'rank' | 'employeeName' | 'totalSales' | 'totalCollections' | 'outstanding' | 'targetAchievement'
  >('rank');
  readonly sortDirection = signal<'asc' | 'desc'>('asc');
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

  readonly filteredData = computed(() => {
    let rows = this.analytics.employeePerformance();
    const q = this.searchDebounced().toLowerCase().trim();
    if (q) {
      rows = rows.filter(
        (r) =>
          r.employeeName.toLowerCase().includes(q) ||
          r.employeeCode.toLowerCase().includes(q)
      );
    }
    const status = this.statusFilter();
    if (status === 'above') rows = rows.filter((r) => r.targetAchievement >= 100);
    else if (status === 'near') rows = rows.filter((r) => r.targetAchievement >= 70 && r.targetAchievement < 100);
    else if (status === 'below') rows = rows.filter((r) => r.targetAchievement < 70);

    const col = this.sortColumn();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      switch (col) {
        case 'employeeName':
          return (a.employeeName || a.employeeCode).localeCompare(b.employeeName || b.employeeCode) * dir;
        case 'totalSales':
          return (a.totalSales - b.totalSales) * dir;
        case 'totalCollections':
          return (a.totalCollections - b.totalCollections) * dir;
        case 'outstanding':
          return (a.outstanding - b.outstanding) * dir;
        case 'targetAchievement':
          return (a.targetAchievement - b.targetAchievement) * dir;
        default:
          return (a.rank - b.rank) * dir;
      }
    });
  });

  readonly pagedData = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredData().slice(start, start + this.pageSize());
  });

  readonly sortIcons = computed((): Record<
    'rank' | 'employeeName' | 'totalSales' | 'totalCollections' | 'outstanding' | 'targetAchievement',
    string
  > => {
    const col = this.sortColumn();
    const dir = this.sortDirection();
    const icon = (c: typeof col) => (col === c ? (dir === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more');
    return {
      rank: icon('rank'),
      employeeName: icon('employeeName'),
      totalSales: icon('totalSales'),
      totalCollections: icon('totalCollections'),
      outstanding: icon('outstanding'),
      targetAchievement: icon('targetAchievement'),
    };
  });

  rankMedal(rank: number): string {
    return RANK_MEDALS[rank] ?? String(rank);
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

  toggleSort(
    column: 'rank' | 'employeeName' | 'totalSales' | 'totalCollections' | 'outstanding' | 'targetAchievement'
  ): void {
    if (this.sortColumn() === column) {
      this.sortDirection.set(this.sortDirection() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortColumn.set(column);
      this.sortDirection.set(column === 'rank' ? 'asc' : 'desc');
    }
    this.pageIndex.set(0);
  }
}
