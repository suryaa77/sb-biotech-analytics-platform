import { Injectable, signal } from '@angular/core';

/** UI-only filter state for dashboard presentation. Does not alter analytics calculations. */
@Injectable({ providedIn: 'root' })
export class FilterUiService {
  readonly month = signal<string>('all');
  readonly quarter = signal<string>('all');
  readonly employee = signal<string>('all');
  readonly dealer = signal<string>('all');
  readonly area = signal<string>('all');
  readonly product = signal<string>('all');
  readonly category = signal<string>('all');
  readonly agingBucket = signal<string>('all');

  reset(): void {
    this.month.set('all');
    this.quarter.set('all');
    this.employee.set('all');
    this.dealer.set('all');
    this.area.set('all');
    this.product.set('all');
    this.category.set('all');
    this.agingBucket.set('all');
  }
}
