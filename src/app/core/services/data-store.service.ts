import { Injectable, computed, signal } from '@angular/core';
import { AppData, EMPTY_APP_DATA } from '../models/data.models';

@Injectable({ providedIn: 'root' })
export class DataStoreService {
  private readonly dataSignal = signal<AppData>({ ...EMPTY_APP_DATA });

  readonly data = this.dataSignal.asReadonly();
  readonly hasData = computed(() => {
    const d = this.dataSignal();
    return (
      d.sales.length > 0 ||
      d.stock.length > 0 ||
      d.aging.length > 0
    );
  });
  readonly fileName = computed(() => this.dataSignal().fileName);
  readonly uploadedAt = computed(() => this.dataSignal().uploadedAt);

  setData(data: AppData): void {
    this.dataSignal.set(data);
  }

  updateSales(sales: AppData['sales']): void {
    this.dataSignal.update((d) => ({ ...d, sales }));
  }

  updateStock(stock: AppData['stock']): void {
    this.dataSignal.update((d) => ({ ...d, stock }));
  }

  updateAging(aging: AppData['aging']): void {
    this.dataSignal.update((d) => ({ ...d, aging }));
  }

  clear(): void {
    this.dataSignal.set({ ...EMPTY_APP_DATA });
  }
}
