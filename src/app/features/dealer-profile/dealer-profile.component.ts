import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-dealer-profile',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    RouterLink,
    MetricCardComponent,
    PageHeaderComponent,
  ],
  templateUrl: './dealer-profile.component.html',
  styleUrl: './dealer-profile.component.scss',
})
export class DealerProfileComponent {
  private readonly route = inject(ActivatedRoute);
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);

  readonly dealerName = computed(() => decodeURIComponent(this.route.snapshot.paramMap.get('name') ?? ''));

  readonly dealer = computed(() =>
    this.analytics.dealerPerformance().find((d) => d.dealerName === this.dealerName())
  );

  readonly lastTransaction = computed(() => {
    const name = this.dealerName();
    const dates = this.store.data().sales
      .filter((s) => s.dealerName === name)
      .map((s) => s.date)
      .sort();
    return dates.pop() ?? '—';
  });

  readonly riskStatus = computed(() => {
    const outstanding = this.dealer()?.outstandingAmount ?? 0;
    if (outstanding > 100000) return { label: 'High Risk', class: 'risk-high' };
    if (outstanding > 30000) return { label: 'Medium Risk', class: 'risk-medium' };
    return { label: 'Low Risk', class: 'risk-low' };
  });

  readonly agingExposure = computed(() => {
    const name = this.dealerName();
    return this.store.data().aging
      .filter((a) => a.dealerName === name)
      .reduce((sum, a) => sum + a.amount, 0);
  });
}
