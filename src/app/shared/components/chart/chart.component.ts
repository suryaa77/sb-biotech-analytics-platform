import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import {
  Chart,
  ChartConfiguration,
  ChartType,
  registerables,
} from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-chart',
  standalone: true,
  template: `<div class="chart-wrap" [class.chart-tall]="tall" [class.chart-compact]="compact"><canvas #canvas></canvas></div>`,
  styles: [
    `
      .chart-wrap {
        position: relative;
        height: 300px;
        width: 100%;
      }
      .chart-compact {
        height: 240px;
      }
      .chart-tall {
        height: 360px;
      }
    `,
  ],
})
export class ChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  @Input() type: ChartType = 'bar';
  @Input() labels: string[] = [];
  @Input() data: number[] = [];
  @Input() label = 'Value';
  @Input() color = '#2563eb';
  @Input() colors: string[] = [];
  @Input() horizontal = false;
  @Input() filled = false;
  @Input() showLegend = false;
  @Input() tall = false;
  @Input() compact = false;

  private chart?: Chart;

  ngAfterViewInit(): void {
    this.render();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      this.chart &&
      (changes['labels'] ||
        changes['data'] ||
        changes['type'] ||
        changes['horizontal'] ||
        changes['filled'])
    ) {
      this.render();
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private render(): void {
    if (!this.canvasRef?.nativeElement) return;

    this.chart?.destroy();

    const isCircular = this.type === 'doughnut' || this.type === 'pie';
    const isLine = this.type === 'line';
    const palette =
      this.colors.length > 0
        ? this.colors
        : [this.color, '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2'];

    const bgColors = isCircular
      ? palette
      : isLine
        ? `${this.color}22`
        : this.horizontal
          ? this.labels.map((_, i) => palette[i % palette.length])
          : this.color;

    const config: ChartConfiguration = {
      type: this.type,
      data: {
        labels: this.labels,
        datasets: [
          {
            label: this.label,
            data: this.data,
            backgroundColor: bgColors,
            borderColor: isCircular ? palette : this.color,
            borderWidth: isLine ? 2.5 : 0,
            fill: this.filled || (isLine && this.filled !== false && this.type === 'line'),
            tension: 0.42,
            borderRadius: this.horizontal || this.type === 'bar' ? 6 : 0,
            pointRadius: isLine ? 3 : 0,
            pointHoverRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: this.horizontal ? 'y' : 'x',
        plugins: {
          legend: {
            display: this.showLegend || isCircular,
            position: 'bottom',
            labels: { padding: 16, usePointStyle: true },
          },
          tooltip: {
            backgroundColor: '#0f172a',
            padding: 12,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => {
                const val = Number(ctx.parsed.x ?? ctx.parsed.y ?? 0);
                return ` ${ctx.dataset.label}: ₹${val.toLocaleString('en-IN')}`;
              },
            },
          },
        },
        scales: isCircular
          ? undefined
          : {
              x: {
                grid: { display: !this.horizontal, color: 'rgba(148,163,184,0.15)' },
                ticks: {
                  callback: this.horizontal
                    ? (v) => `₹${Number(v).toLocaleString('en-IN', { notation: 'compact' })}`
                    : undefined,
                  maxRotation: this.horizontal ? 0 : 45,
                  font: { size: 11 },
                },
              },
              y: {
                grid: { display: this.horizontal, color: 'rgba(148,163,184,0.15)' },
                ticks: {
                  callback: !this.horizontal
                    ? (v) => `₹${Number(v).toLocaleString('en-IN', { notation: 'compact' })}`
                    : undefined,
                  font: { size: 11 },
                },
              },
            },
      },
    };

    this.chart = new Chart(this.canvasRef.nativeElement, config);
  }
}
