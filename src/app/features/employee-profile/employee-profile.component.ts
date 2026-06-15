import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { ChartComponent } from '../../shared/components/chart/chart.component';
import { MetricCardComponent } from '../../shared/components/metric-card/metric-card.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-employee-profile',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    RouterLink,
    DecimalPipe,
    ChartComponent,
    MetricCardComponent,
    PageHeaderComponent,
  ],
  templateUrl: './employee-profile.component.html',
  styleUrl: './employee-profile.component.scss',
})
export class EmployeeProfileComponent {
  private readonly route = inject(ActivatedRoute);
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);

  readonly employeeKey = computed(() => decodeURIComponent(this.route.snapshot.paramMap.get('id') ?? ''));

  readonly employee = computed(() => {
    const key = this.employeeKey();
    return this.analytics.employeePerformance().find(
      (e) => e.employeeCode === key || e.employeeName === key
    );
  });

  readonly dealerCoverage = computed(() => {
    const key = this.employeeKey();
    const sales = this.store.data().sales.filter(
      (s) => (s.employeeCode || s.employeeName) === key
    );
    const byDealer = new Map<string, number>();
    for (const row of sales) {
      byDealer.set(row.dealerName, (byDealer.get(row.dealerName) ?? 0) + row.sales);
    }
    return [...byDealer.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  });

  readonly monthlyHistory = computed(() => {
    const key = this.employeeKey();
    const sales = this.store.data().sales.filter(
      (s) => (s.employeeCode || s.employeeName) === key
    );
    const byMonth = new Map<string, number>();
    for (const row of sales) {
      const month = row.date?.slice(0, 7) || 'Unknown';
      byMonth.set(month, (byMonth.get(month) ?? 0) + row.sales);
    }
    return [...byMonth.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  readonly outstanding = computed(() => {
    const key = this.employeeKey();
    return this.store.data().sales
      .filter((s) => (s.employeeCode || s.employeeName) === key)
      .reduce((sum, s) => sum + s.outstanding, 0);
  });

  monthlyLabels(): string[] {
    return this.monthlyHistory().map((m) => m.label);
  }

  monthlyValues(): number[] {
    return this.monthlyHistory().map((m) => m.value);
  }

  dealerLabels(): string[] {
    return this.dealerCoverage().map((d) => d.label);
  }

  dealerValues(): number[] {
    return this.dealerCoverage().map((d) => d.value);
  }
}
