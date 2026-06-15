import { Component, computed, inject, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { DataStoreService } from '../../../core/services/data-store.service';
import { FilterUiService } from '../../../core/services/filter-ui.service';

@Component({
  selector: 'app-filter-bar',
  standalone: true,
  imports: [FormsModule, MatFormFieldModule, MatSelectModule, MatIconModule, MatButtonModule],
  templateUrl: './filter-bar.component.html',
  styleUrl: './filter-bar.component.scss',
})
export class FilterBarComponent {
  @Input() compact = false;

  readonly filters = inject(FilterUiService);
  private readonly store = inject(DataStoreService);

  readonly months = computed(() => {
    const dates = new Set(
      this.store.data().sales.map((s) => s.date?.slice(0, 7)).filter(Boolean)
    );
    return ['all', ...[...dates].sort().reverse()];
  });

  readonly employees = computed(() => {
    const set = new Set(
      this.store
        .data()
        .sales.map((s) => s.employeeName || s.employeeCode)
        .filter(Boolean)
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

  readonly quarters = ['all', 'Q1', 'Q2', 'Q3', 'Q4'];

  reset(): void {
    this.filters.reset();
  }
}
