import { Injectable, computed, inject } from '@angular/core';
import { EMPTY_REVIEW_CONTEXT } from '../models/review-context.models';
import { DataStoreService } from './data-store.service';

@Injectable({ providedIn: 'root' })
export class ReviewContextService {
  private readonly store = inject(DataStoreService);

  readonly context = computed(() => this.store.data().reviewContext ?? EMPTY_REVIEW_CONTEXT);

  readonly hasContext = computed(() => !!this.store.data().reviewContext?.startDate);

  readonly quarterDisplay = computed(() => {
    const ctx = this.context();
    if (!ctx.startDate) return '—';
    return ctx.quarterLabel;
  });

  readonly periodDisplay = computed(() => this.context().reviewPeriodLabel || '—');

  readonly uploadDateDisplay = computed(() => {
    const ts = this.context().uploadedAt || this.store.uploadedAt()?.toISOString();
    if (!ts) return '—';
    return new Date(ts).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  });
}
