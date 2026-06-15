import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { DataStoreService } from '../../core/services/data-store.service';
import { generateId } from '../../core/utils/column-mapper';
import { SalesRow } from '../../core/models/data.models';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

type SheetType = 'sales' | 'stock' | 'aging';

@Component({
  selector: 'app-data-grid',
  standalone: true,
  imports: [
    FormsModule,
    MatTableModule,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    EmptyStateComponent,
    PageHeaderComponent,
  ],
  templateUrl: './data-grid.component.html',
  styleUrl: './data-grid.component.scss',
})
export class DataGridComponent {
  private readonly store = inject(DataStoreService);
  private readonly snackBar = inject(MatSnackBar);

  readonly activeSheet = signal<SheetType>('sales');
  readonly search = signal('');

  readonly salesColumns = [
    'date',
    'employeeCode',
    'employeeName',
    'dealerName',
    'area',
    'sales',
    'collections',
    'outstanding',
    'actions',
  ];

  readonly stockColumns = [
    'product',
    'openingStock',
    'receivedStock',
    'soldStock',
    'closingStock',
    'actions',
  ];

  readonly agingColumns = [
    'dealerName',
    'invoiceNo',
    'invoiceDate',
    'amount',
    'daysOutstanding',
    'actions',
  ];

  readonly filteredSales = computed(() => this.filterRows(this.store.data().sales));
  readonly filteredStock = computed(() => this.filterRows(this.store.data().stock));
  readonly filteredAging = computed(() => this.filterRows(this.store.data().aging));

  hasData = this.store.hasData;

  updateSalesCell(row: SalesRow, field: string, value: string): void {
    const sales = this.store.data().sales.map((r) => {
      if (r.id !== row.id) return r;
      const updated = { ...r };
      if (['sales', 'collections', 'outstanding', 'target'].includes(field)) {
        updated[field] = parseFloat(value) || 0;
        if (field === 'sales' || field === 'collections') {
          updated.outstanding = Math.max(0, updated.sales - updated.collections);
        }
      } else {
        updated[field] = value;
      }
      return updated;
    });
    this.store.updateSales(sales);
  }

  updateStockCell(rowId: string, field: string, value: string): void {
    const stock = this.store.data().stock.map((r) => {
      if (r.id !== rowId) return r;
      const updated = { ...r, [field]: ['product'].includes(field) ? value : parseFloat(value) || 0 };
      if (['openingStock', 'receivedStock', 'soldStock'].includes(field)) {
        updated.closingStock = updated.openingStock + updated.receivedStock - updated.soldStock;
      }
      return updated;
    });
    this.store.updateStock(stock);
  }

  updateAgingCell(rowId: string, field: string, value: string): void {
    const aging = this.store.data().aging.map((r) => {
      if (r.id !== rowId) return r;
      return {
        ...r,
        [field]: ['amount', 'daysOutstanding'].includes(field) ? parseFloat(value) || 0 : value,
      };
    });
    this.store.updateAging(aging);
  }

  addSalesRow(): void {
    const sales = [
      ...this.store.data().sales,
      {
        id: generateId(),
        date: new Date().toISOString().slice(0, 10),
        employeeCode: '',
        employeeName: '',
        dealerName: '',
        area: '',
        sales: 0,
        collections: 0,
        outstanding: 0,
      },
    ];
    this.store.updateSales(sales);
    this.snackBar.open('Row added', '', { duration: 2000 });
  }

  deleteSalesRow(id: string): void {
    this.store.updateSales(this.store.data().sales.filter((r) => r.id !== id));
  }

  deleteStockRow(id: string): void {
    this.store.updateStock(this.store.data().stock.filter((r) => r.id !== id));
  }

  deleteAgingRow(id: string): void {
    this.store.updateAging(this.store.data().aging.filter((r) => r.id !== id));
  }

  private filterRows<T extends { [key: string]: unknown }>(rows: T[]): T[] {
    const q = this.search().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      Object.values(r).some((v) => String(v).toLowerCase().includes(q))
    );
  }
}
