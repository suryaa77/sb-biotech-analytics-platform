import { ScrollingModule } from '@angular/cdk/scrolling';
import { DecimalPipe, NgClass } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { AgingReviewService } from '../../core/services/aging-review.service';
import { ReviewContextService } from '../../core/services/review-context.service';
import { rowHasError, rowHasWarning } from '../../core/utils/aging.utils';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { ReviewContextBannerComponent } from '../../shared/components/review-context-banner/review-context-banner.component';

@Component({
  selector: 'app-aging-review',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ScrollingModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatExpansionModule,
    MatSnackBarModule,
    MatTooltipModule,
    NgClass,
    RouterLink,
    DecimalPipe,
    EmptyStateComponent,
    ReviewContextBannerComponent,
  ],
  templateUrl: './aging-review.component.html',
  styleUrl: './aging-review.component.scss',
})
export class AgingReviewComponent {
  readonly reviewSvc = inject(AgingReviewService);
  readonly review = inject(ReviewContextService);
  private readonly snack = inject(MatSnackBar);

  readonly bulkEmployee = signal('');
  readonly bulkRegion = signal('');
  readonly bulkBucket = signal('90+ Days');
  readonly mappingDealer = signal('');
  readonly mappingEmployee = signal('');
  readonly mappingRegion = signal('');

  readonly issues = this.reviewSvc.validationIssues;

  cellClass(rowId: string, field: string): string {
    if (this.reviewSvc.isCellEdited(rowId, field)) return 'cell-edited';
    if (this.reviewSvc.isCellAutoCorrected(rowId, field)) return 'cell-autocorrect';
    if (rowHasError(rowId, this.issues())) return 'cell-error';
    if (rowHasWarning(rowId, this.issues())) return 'cell-warn';
    return '';
  }

  onFilterChange(): void {
    /* triggers signal reads in parent */
  }

  applyDealerMapping(): void {
    const dealer = this.mappingDealer().trim();
    if (!dealer || !this.mappingEmployee().trim()) return;
    this.reviewSvc.assignDealerMapping(dealer, this.mappingEmployee().trim(), this.mappingRegion().trim());
    this.snack.open(`Mapping saved for ${dealer}`, 'Close', { duration: 2500 });
  }

  runBulkAssign(): void {
    if (!this.bulkEmployee().trim()) return;
    this.reviewSvc.bulkAssignEmployee(this.bulkEmployee().trim(), this.bulkRegion().trim());
    this.snack.open('Employee assigned to selected dealers', 'Close', { duration: 2500 });
  }

  runBulkBucket(): void {
    this.reviewSvc.bulkMoveBucket(this.bulkBucket());
    this.snack.open('Bucket updated for selected rows', 'Close', { duration: 2500 });
  }

  markSelectedReviewed(): void {
    const ids = [...this.reviewSvc.filteredRows().filter((r) => this.reviewSvc.isSelected(r.id)).map((r) => r.id)];
    if (!ids.length) return;
    this.reviewSvc.markReviewed(ids);
  }

  trackRow = (_: number, row: { id: string }) => row.id;

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.reviewSvc.undo();
    }
    if (event.key === 'y' || (event.key === 'z' && event.shiftKey)) {
      event.preventDefault();
      this.reviewSvc.redo();
    }
  }
}
