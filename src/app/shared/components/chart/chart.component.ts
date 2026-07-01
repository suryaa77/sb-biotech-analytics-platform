import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  Injector,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  afterNextRender,
  inject,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Chart, ChartConfiguration, ChartType, registerables } from 'chart.js';

Chart.register(...registerables);

type ChartPhase = 'loading' | 'empty' | 'ready' | 'error';

@Component({
  selector: 'app-chart',
  standalone: true,
  imports: [MatIconModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (phase) {
      @case ('loading') {
        <div class="chart-empty chart-loading">
          <mat-icon>hourglass_empty</mat-icon>
          <span>Loading chart…</span>
        </div>
      }
      @case ('error') {
        <div class="chart-empty chart-error">
          <mat-icon>error_outline</mat-icon>
          <span>{{ errorMessage }}</span>
          <button mat-stroked-button type="button" (click)="retry()">Retry</button>
        </div>
      }
      @case ('empty') {
        <div class="chart-empty">
          <mat-icon>{{ emptyIcon }}</mat-icon>
          <span>{{ displayEmptyMessage }}</span>
        </div>
      }
      @case ('ready') {
        <div class="chart-wrap" [class.chart-tall]="tall" [class.chart-compact]="compact">
          <canvas #canvas></canvas>
        </div>
      }
    }
  `,
  styles: [
    `
      .chart-wrap {
        position: relative;
        height: 300px;
        width: 100%;
      }
      .chart-compact {
        height: 220px;
      }
      .chart-tall {
        height: 360px;
      }
      .chart-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 180px;
        padding: 20px;
        text-align: center;
        color: var(--text-muted);
        background: linear-gradient(135deg, rgba(15, 76, 129, 0.03), rgba(31, 122, 224, 0.02));
        border-radius: var(--radius-sm);
        border: 1px dashed var(--border-color);
        mat-icon {
          font-size: 28px;
          width: 28px;
          height: 28px;
          margin-bottom: 8px;
          opacity: 0.55;
          color: var(--primary-brand);
        }
        span {
          font-size: 0.84rem;
          max-width: 300px;
          line-height: 1.45;
        }
      }
      .chart-loading {
        min-height: 120px;
      }
      .chart-error mat-icon {
        color: var(--danger, #dc2626);
        opacity: 0.85;
      }
      .chart-error button {
        margin-top: 12px;
      }
    `,
  ],
})
export class ChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  @ViewChild('canvas') canvasRef?: ElementRef<HTMLCanvasElement>;

  @Input() type: ChartType = 'bar';
  @Input() labels: string[] = [];
  @Input() data: number[] = [];
  @Input() label = 'Value';
  @Input() color = '#0f4c81';
  @Input() colors: string[] = [];
  @Input() horizontal = false;
  @Input() filled = false;
  @Input() showLegend = false;
  @Input() tall = false;
  @Input() compact = false;
  @Input() minPoints = 1;
  @Input() emptyMessage = 'No data available for this chart';
  @Input() emptyIcon = 'bar_chart';
  /** Stagger chart init to avoid blocking the main thread when many charts mount at once. */
  @Input() renderDelay = 0;

  protected phase: ChartPhase = 'loading';
  protected errorMessage = 'Chart could not be rendered.';

  private chart?: Chart;
  private activated = false;
  private renderPending = false;
  private observer?: IntersectionObserver;
  private renderTimer?: ReturnType<typeof setTimeout>;
  private fallbackTimer?: ReturnType<typeof setTimeout>;
  private errorTimer?: ReturnType<typeof setTimeout>;
  private lastFingerprint = '';
  private canvasRetryTimer?: ReturnType<typeof setTimeout>;

  get hasData(): boolean {
    return (
      this.labels.length > 0 &&
      this.data.length === this.labels.length &&
      this.data.length >= this.minPoints &&
      this.data.some((v) => v > 0)
    );
  }

  get displayEmptyMessage(): string {
    if (this.labels.length > 0 && this.data.length > 0 && this.data.length < this.minPoints) {
      return this.emptyMessage || 'Not enough data points to display a trend for this review period.';
    }
    return this.emptyMessage;
  }

  ngAfterViewInit(): void {
    if (this.isInViewport()) {
      this.activate();
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          this.activate();
          this.observer?.disconnect();
          this.observer = undefined;
        }
      },
      { rootMargin: '80px' }
    );
    this.observer.observe(this.host.nativeElement);

    this.fallbackTimer = setTimeout(() => {
      this.fallbackTimer = undefined;
      if (!this.activated) {
        this.activate();
      }
    }, 500);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.activated) return;
    if (changes['labels'] || changes['data'] || changes['type']) {
      this.syncPhase();
      this.scheduleRender();
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (this.renderTimer) clearTimeout(this.renderTimer);
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
    if (this.errorTimer) clearTimeout(this.errorTimer);
    if (this.canvasRetryTimer) clearTimeout(this.canvasRetryTimer);
    this.chart?.destroy();
    this.chart = undefined;
  }

  retry(): void {
    this.errorMessage = 'Chart could not be rendered.';
    this.lastFingerprint = '';
    this.renderPending = true;
    this.syncPhase();
    this.armErrorTimeout();
    this.scheduleRender(true);
  }

  private isInViewport(): boolean {
    const rect = this.host.nativeElement.getBoundingClientRect();
    return rect.top < window.innerHeight + 80 && rect.bottom > -80;
  }

  private activate(): void {
    if (this.activated) return;
    this.activated = true;
    if (this.fallbackTimer) {
      clearTimeout(this.fallbackTimer);
      this.fallbackTimer = undefined;
    }
    this.syncPhase();
    this.cdr.markForCheck();

    if (this.hasData) {
      this.renderPending = true;
      this.armErrorTimeout();
    }

    afterNextRender(
      () => {
        this.scheduleRender();
      },
      { injector: this.injector }
    );
  }

  private armErrorTimeout(): void {
    this.clearErrorTimer();
    this.errorTimer = setTimeout(() => {
      if (this.renderPending && this.hasData && !this.chart) {
        this.phase = 'error';
        this.errorMessage = 'Chart could not be rendered.';
        this.renderPending = false;
        this.cdr.markForCheck();
      }
    }, 2000);
  }

  private syncPhase(): void {
    if (!this.hasData) {
      if (this.chart) {
        this.chart.destroy();
        this.chart = undefined;
      }
      this.phase = 'empty';
      this.renderPending = false;
      this.clearErrorTimer();
      return;
    }
    if (this.phase === 'error') return;
    this.phase = 'ready';
  }

  private clearErrorTimer(): void {
    if (this.errorTimer) {
      clearTimeout(this.errorTimer);
      this.errorTimer = undefined;
    }
  }

  private finishRender(): void {
    this.renderPending = false;
    this.clearErrorTimer();
  }

  private fingerprint(): string {
    return `${this.type}|${this.horizontal}|${this.filled}|${this.minPoints}|${this.labels.join('\u0001')}|${this.data.join(',')}`;
  }

  private scheduleRender(force = false): void {
    if (!this.activated) return;

    if (!this.hasData) {
      if (this.chart) {
        this.chart.destroy();
        this.chart = undefined;
      }
      this.lastFingerprint = this.fingerprint();
      this.phase = 'empty';
      this.renderPending = false;
      this.clearErrorTimer();
      this.cdr.markForCheck();
      return;
    }

    this.phase = 'ready';
    const fp = this.fingerprint();
    if (!force && fp === this.lastFingerprint && this.chart) return;

    if (this.renderTimer) clearTimeout(this.renderTimer);
    this.renderTimer = setTimeout(() => {
      this.renderTimer = undefined;
      this.renderChart(fp, 0);
    }, this.renderDelay);
  }

  private renderChart(fp: string, attempt: number): void {
    if (!this.hasData) {
      this.phase = 'empty';
      this.renderPending = false;
      this.cdr.markForCheck();
      return;
    }

    this.phase = 'ready';
    this.cdr.detectChanges();

    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) {
      if (attempt < 12) {
        this.canvasRetryTimer = setTimeout(() => this.renderChart(fp, attempt + 1), 16);
        return;
      }
      this.phase = 'error';
      this.errorMessage = 'Unable to render chart.';
      this.renderPending = false;
      this.cdr.markForCheck();
      return;
    }

    try {
      if (this.chart) {
        this.chart.data.labels = this.labels;
        const ds = this.chart.data.datasets[0];
        ds.data = this.data;
        this.chart.update('none');
        this.lastFingerprint = fp;
        this.finishRender();
        this.cdr.markForCheck();
        return;
      }

      this.chart = new Chart(canvas, this.buildConfig());
      this.lastFingerprint = fp;
      this.finishRender();
      this.cdr.markForCheck();
    } catch {
      this.chart?.destroy();
      this.chart = undefined;
      this.phase = 'error';
      this.errorMessage = 'Unable to render chart.';
      this.renderPending = false;
      this.cdr.markForCheck();
    }
  }

  private buildConfig(): ChartConfiguration {
    const isCircular = this.type === 'doughnut' || this.type === 'pie';
    const isLine = this.type === 'line';
    const palette =
      this.colors.length > 0
        ? this.colors
        : ['#0f4c81', '#1f7ae0', '#16a34a', '#f59e0b', '#dc2626', '#0891b2', '#7c3aed', '#64748b'];

    const bgColors = isCircular
      ? palette
      : isLine
        ? `${this.color}22`
        : this.horizontal
          ? this.labels.map((_, i) => palette[i % palette.length])
          : this.color;

    return {
      type: this.type,
      data: {
        labels: this.labels,
        datasets: [
          {
            label: this.label,
            data: this.data,
            backgroundColor: bgColors,
            borderColor: isCircular ? palette : this.color,
            borderWidth: isLine ? 2.5 : isCircular ? 1 : 0,
            fill: this.filled,
            tension: 0.35,
            borderRadius: this.horizontal || this.type === 'bar' ? 6 : 0,
            pointRadius: isLine ? 4 : 0,
            pointHoverRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        indexAxis: this.horizontal ? 'y' : 'x',
        plugins: {
          legend: {
            display: this.showLegend || isCircular,
            position: 'bottom',
            labels: { padding: 10, usePointStyle: true, font: { size: 10 } },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 12,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const val = Number(ctx.parsed.x ?? ctx.parsed.y ?? 0);
                const prefix = this.label.includes('%') ? '' : 'Rs ';
                const suffix = this.label.includes('%') ? '%' : '';
                return ` ${ctx.dataset.label}: ${prefix}${val.toLocaleString('en-IN')}${suffix}`;
              },
            },
          },
        },
        scales: isCircular
          ? undefined
          : {
              x: {
                grid: { display: !this.horizontal, color: 'rgba(148,163,184,0.12)' },
                ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
              },
              y: {
                grid: { display: this.horizontal, color: 'rgba(148,163,184,0.12)' },
                ticks: {
                  font: { size: 10 },
                  callback: (v) => {
                    const n = Number(v);
                    if (this.label.includes('%')) return `${n}%`;
                    return `Rs ${n.toLocaleString('en-IN', { notation: 'compact' })}`;
                  },
                },
              },
            },
      },
    };
  }
}
