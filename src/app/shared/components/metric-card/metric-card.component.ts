import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-metric-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, CurrencyPipe, DecimalPipe],
  template: `
    <div class="kpi-card" [class.kpi-large]="large">
      <div class="kpi-top">
        <div class="kpi-icon" [style.background]="iconBg">
          <mat-icon>{{ icon }}</mat-icon>
        </div>
        @if (trend) {
          <span class="kpi-trend" [class.up]="trendUp" [class.down]="!trendUp">{{ trend }}</span>
        }
      </div>
      <span class="kpi-label">{{ label }}</span>
      @if (isCurrency) {
        <span class="kpi-value">{{ displayCurrency(value) }}</span>
      } @else if (isPercent) {
        <span class="kpi-value">{{ value | number: '1.0-1' }}%</span>
      } @else {
        <span class="kpi-value">{{ value }}</span>
      }
      @if (subtitle) {
        <span class="kpi-sub">{{ subtitle }}</span>
      }
    </div>
  `,
  styles: [
    `
      .kpi-card {
        background: var(--card-bg);
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        padding: 20px 22px;
        box-shadow: var(--shadow-sm);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
        height: 100%;
      }
      .kpi-card:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-md);
      }
      .kpi-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 14px;
      }
      .kpi-icon {
        width: 44px;
        height: 44px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
      }
      .kpi-icon mat-icon {
        font-size: 22px;
        width: 22px;
        height: 22px;
      }
      .kpi-trend {
        font-size: 0.75rem;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 20px;
      }
      .kpi-trend.up {
        color: var(--success);
        background: rgba(22, 163, 74, 0.12);
      }
      .kpi-trend.down {
        color: var(--danger);
        background: rgba(220, 38, 38, 0.1);
      }
      .kpi-label {
        display: block;
        font-size: 0.8rem;
        font-weight: 500;
        color: var(--text-muted);
        text-transform: uppercase;
        letter-spacing: 0.06em;
        margin-bottom: 6px;
      }
      .kpi-value {
        display: block;
        font-size: 1.75rem;
        font-weight: 700;
        line-height: 1.15;
        color: var(--text-primary);
        letter-spacing: -0.02em;
      }
      .kpi-large .kpi-value {
        font-size: 2.1rem;
      }
      .kpi-sub {
        display: block;
        font-size: 0.8rem;
        color: var(--text-muted);
        margin-top: 6px;
      }
    `,
  ],
})
export class MetricCardComponent {
  @Input() label = '';
  @Input() value: string | number = 0;
  @Input() icon = 'analytics';
  @Input() iconBg = '#2563eb';
  @Input() subtitle = '';
  @Input() trend = '';
  @Input() trendUp = true;
  @Input() isCurrency = false;
  @Input() isPercent = false;
  @Input() large = false;

  displayCurrency(val: string | number): string {
    const n = typeof val === 'number' ? val : parseFloat(String(val)) || 0;
    if (n >= 100000) {
      return `₹${(n / 100000).toFixed(2)} L`;
    }
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(n);
  }
}
