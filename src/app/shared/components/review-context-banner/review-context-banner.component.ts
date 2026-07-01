import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ReviewContextService } from '../../../core/services/review-context.service';
import { DataStoreService } from '../../../core/services/data-store.service';

@Component({
  selector: 'app-review-context-banner',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (store.hasData() && review.hasContext()) {
      <div class="review-banner">
        <div class="review-item">
          <mat-icon>event</mat-icon>
          <div>
            <span>Quarter Under Review</span>
            <strong>{{ review.quarterDisplay() }}</strong>
          </div>
        </div>
        <div class="review-item">
          <mat-icon>date_range</mat-icon>
          <div>
            <span>Review Period</span>
            <strong>{{ review.periodDisplay() }}</strong>
          </div>
        </div>
        <div class="review-item">
          <mat-icon>description</mat-icon>
          <div>
            <span>Workbook</span>
            <strong>{{ review.context().workbookName }}</strong>
          </div>
        </div>
        <div class="review-item">
          <mat-icon>schedule</mat-icon>
          <div>
            <span>Uploaded</span>
            <strong>{{ review.uploadDateDisplay() }}</strong>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .review-banner {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 12px;
        padding: 14px 18px;
        margin-bottom: 20px;
        background: linear-gradient(135deg, rgba(15, 76, 129, 0.06), rgba(31, 122, 224, 0.04));
        border: 1px solid var(--border-color);
        border-radius: var(--radius-md);
        border-left: 4px solid var(--primary-brand);
      }
      .review-item {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        min-width: 0;
        mat-icon {
          color: var(--primary-brand);
          font-size: 20px;
          width: 20px;
          height: 20px;
          margin-top: 2px;
          flex-shrink: 0;
        }
        span {
          display: block;
          font-size: 0.68rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--text-muted);
        }
        strong {
          display: block;
          font-size: 0.9rem;
          font-weight: 600;
          word-break: break-word;
          margin-top: 2px;
        }
      }
    `,
  ],
})
export class ReviewContextBannerComponent {
  readonly review = inject(ReviewContextService);
  readonly store = inject(DataStoreService);
}
