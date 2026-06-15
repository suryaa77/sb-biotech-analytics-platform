import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataStoreService } from '../../core/services/data-store.service';
import { ExportService } from '../../core/services/export.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-export',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    EmptyStateComponent,
    PageHeaderComponent,
  ],
  templateUrl: './export.component.html',
  styleUrl: './export.component.scss',
})
export class ExportComponent {
  private readonly exportSvc = inject(ExportService);
  private readonly snackBar = inject(MatSnackBar);
  readonly store = inject(DataStoreService);

  exportExcel(): void {
    this.exportSvc.downloadExcel(this.store.data());
    this.snackBar.open('Excel file downloaded', '', { duration: 3000 });
  }

  exportCsv(): void {
    this.exportSvc.downloadCsv(this.store.data());
    this.snackBar.open('CSV file downloaded', '', { duration: 3000 });
  }

  exportPdf(): void {
    this.exportSvc.downloadPdfSummary(this.store.data());
    this.snackBar.open('PDF summary downloaded', '', { duration: 3000 });
  }
}
