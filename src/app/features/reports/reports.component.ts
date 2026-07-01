import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { EmployeePerformance } from '../../core/models/data.models';
import { AnalyticsService } from '../../core/services/analytics.service';
import { DataStoreService } from '../../core/services/data-store.service';
import { ExportService } from '../../core/services/export.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-reports',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    EmptyStateComponent,
    ReviewContextBannerComponent,
    DecimalPipe,
  ],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  private readonly exportSvc = inject(ExportService);
  private readonly snack = inject(MatSnackBar);
  readonly store = inject(DataStoreService);
  readonly analytics = inject(AnalyticsService);
  readonly review = inject(ReviewContextService);

  readonly employees = computed(() => this.analytics.employeePerformance());

  downloadManagementPdf(): void {
    const data = this.store.data();
    if (!this.store.hasData()) return;
    this.exportSvc.downloadManagementReviewPdf(data);
    this.snack.open('Management Review PDF downloaded', 'Close', { duration: 3000 });
  }

  downloadEmployeePdf(emp: EmployeePerformance): void {
    const data = this.store.data();
    if (!this.store.hasData()) return;
    this.exportSvc.downloadEmployeePdf(data, { ...emp });
    this.snack.open(`Report for ${emp.employeeName || emp.employeeCode} downloaded`, 'Close', {
      duration: 3000,
    });
  }

  downloadAllEmployeePdfs(): void {
    const data = this.store.data();
    if (!this.employees().length) return;
    this.exportSvc.downloadAllEmployeePdfs(data);
    this.snack.open(`${this.employees().length} employee reports downloaded`, 'Close', {
      duration: 4000,
    });
  }
}
