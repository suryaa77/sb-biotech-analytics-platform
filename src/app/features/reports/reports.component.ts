import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataStoreService } from '../../core/services/data-store.service';
import { ExportService } from '../../core/services/export.service';
import { AnalysisFiltersComponent } from '../../shared/components/analysis-filters/analysis-filters.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';

interface ReportItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  formats: ('pdf' | 'excel')[];
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    AnalysisFiltersComponent,
    EmptyStateComponent,
  ],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  private readonly exportSvc = inject(ExportService);
  private readonly snack = inject(MatSnackBar);
  readonly store = inject(DataStoreService);

  readonly reports: ReportItem[] = [
    {
      id: 'monthly',
      title: 'Monthly Review Report',
      description: 'Executive KPIs, top performers, and collection summary for monthly meetings.',
      icon: 'calendar_month',
      formats: ['pdf', 'excel'],
    },
    {
      id: 'quarterly',
      title: 'Quarterly Performance Report',
      description: 'Quarter-over-quarter sales, collections, and target achievement.',
      icon: 'date_range',
      formats: ['pdf', 'excel'],
    },
    {
      id: 'employee',
      title: 'Employee Performance Report',
      description: 'Ranked employee sales, collections, and target status.',
      icon: 'groups',
      formats: ['pdf', 'excel'],
    },
    {
      id: 'dealer',
      title: 'Dealer Performance Report',
      description: 'Dealer rankings, outstanding balances, and risk indicators.',
      icon: 'store',
      formats: ['pdf', 'excel'],
    },
    {
      id: 'collection',
      title: 'Collection Report',
      description: 'Collection trends, efficiency, and priority dealers.',
      icon: 'payments',
      formats: ['pdf', 'excel'],
    },
    {
      id: 'aging',
      title: 'Aging Report',
      description: 'Aging buckets, high-risk dealers, and recovery priorities.',
      icon: 'schedule',
      formats: ['pdf', 'excel'],
    },
  ];

  exportReport(report: ReportItem, format: 'pdf' | 'excel'): void {
    const data = this.store.data();
    if (!this.store.hasData()) return;

    if (format === 'pdf') {
      this.exportSvc.downloadPdfSummary(data);
      this.snack.open(`${report.title} downloaded as PDF`, 'Close', { duration: 3000 });
    } else {
      this.exportSvc.downloadExcel(data);
      this.snack.open(`${report.title} downloaded as Excel`, 'Close', { duration: 3000 });
    }
  }
}
