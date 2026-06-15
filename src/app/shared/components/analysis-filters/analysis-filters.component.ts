import { Component, computed, inject, Input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { DataStoreService } from '../../../core/services/data-store.service';
import { FilterUiService } from '../../../core/services/filter-ui.service';

export type AnalysisFilterField =
  | 'month'
  | 'quarter'
  | 'employee'
  | 'dealer'
  | 'area'
  | 'product'
  | 'category'
  | 'agingBucket';

@Component({
  selector: 'app-analysis-filters',
  standalone: true,
  imports: [FormsModule, MatCardModule, MatFormFieldModule, MatSelectModule, MatButtonModule, MatIconModule],
  templateUrl: './analysis-filters.component.html',
  styleUrl: './analysis-filters.component.scss',
})
export class AnalysisFiltersComponent implements OnInit {
  @Input({ required: true }) fields: AnalysisFilterField[] = [];

  readonly filters = inject(FilterUiService);
  private readonly store = inject(DataStoreService);

  readonly draftMonth = signal('all');
  readonly draftQuarter = signal('all');
  readonly draftEmployee = signal('all');
  readonly draftDealer = signal('all');
  readonly draftArea = signal('all');
  readonly draftProduct = signal('all');
  readonly draftCategory = signal('all');
  readonly draftAgingBucket = signal('all');

  readonly months = computed(() => {
    const dates = new Set(
      this.store.data().sales.map((s) => s.date?.slice(0, 7)).filter(Boolean)
    );
    return ['all', ...[...dates].sort().reverse()];
  });

  readonly employees = computed(() => {
    const set = new Set(
      this.store.data().sales.map((s) => s.employeeName || s.employeeCode).filter(Boolean)
    );
    return ['all', ...[...set].sort()];
  });

  readonly dealers = computed(() => {
    const set = new Set(this.store.data().sales.map((s) => s.dealerName).filter(Boolean));
    return ['all', ...[...set].sort()];
  });

  readonly areas = computed(() => {
    const set = new Set(this.store.data().sales.map((s) => s.area).filter(Boolean));
    return ['all', ...[...set].sort()];
  });

  readonly products = computed(() => {
    const set = new Set(this.store.data().stock.map((s) => s.product).filter(Boolean));
    return ['all', ...[...set].sort()];
  });

  readonly categories = computed(() => ['all', 'Stock', 'Inventory']);

  readonly quarters = ['all', 'Q1', 'Q2', 'Q3', 'Q4'];
  readonly agingBuckets = ['all', '0-30 Days', '31-60 Days', '61-90 Days', '90+ Days'];

  ngOnInit(): void {
    this.syncFromService();
  }

  show(field: AnalysisFilterField): boolean {
    return this.fields.includes(field);
  }

  apply(): void {
    if (this.show('month')) this.filters.month.set(this.draftMonth());
    if (this.show('quarter')) this.filters.quarter.set(this.draftQuarter());
    if (this.show('employee')) this.filters.employee.set(this.draftEmployee());
    if (this.show('dealer')) this.filters.dealer.set(this.draftDealer());
    if (this.show('area')) this.filters.area.set(this.draftArea());
    if (this.show('product')) this.filters.product.set(this.draftProduct());
    if (this.show('category')) this.filters.category.set(this.draftCategory());
    if (this.show('agingBucket')) this.filters.agingBucket.set(this.draftAgingBucket());
  }

  reset(): void {
    this.filters.reset();
    this.syncFromService();
  }

  private syncFromService(): void {
    this.draftMonth.set(this.filters.month());
    this.draftQuarter.set(this.filters.quarter());
    this.draftEmployee.set(this.filters.employee());
    this.draftDealer.set(this.filters.dealer());
    this.draftArea.set(this.filters.area());
    this.draftProduct.set(this.filters.product());
    this.draftCategory.set(this.filters.category());
    this.draftAgingBucket.set(this.filters.agingBucket());
  }
}
