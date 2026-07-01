import { Component, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

export type EmptyStateWorkflow = 'quarterly' | 'aging';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [MatCardModule, MatIconModule, MatButtonModule, RouterLink],
  template: `
    <mat-card class="empty-state">
      <div class="empty-icon">
        <mat-icon>{{ workflow() === 'aging' ? 'schedule' : 'analytics' }}</mat-icon>
      </div>
      <h3>No Data Yet</h3>
      @if (workflow() === 'quarterly') {
        <p>Upload a quarterly review workbook with Sales, Collections, and Targets to get started.</p>
        <button mat-flat-button color="primary" routerLink="/quarterly/upload">
          <mat-icon>upload_file</mat-icon>
          Upload Quarterly Workbook
        </button>
      } @else {
        <p>Upload a Tally aging or outstanding receivables export to get started.</p>
        <button mat-flat-button color="primary" routerLink="/aging/upload">
          <mat-icon>schedule</mat-icon>
          Upload Aging Workbook
        </button>
      }
    </mat-card>
  `,
  styles: [
    `
      .empty-state {
        text-align: center;
        padding: 56px 32px;
        border-radius: var(--radius-lg);
        max-width: 480px;
        margin: 48px auto;
      }
      .empty-icon {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        background: var(--accent-soft);
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 20px;
        mat-icon {
          font-size: 36px;
          width: 36px;
          height: 36px;
          color: var(--accent);
        }
      }
      h3 {
        margin: 0 0 8px;
        font-size: 1.25rem;
      }
      p {
        margin: 0 0 24px;
        color: var(--text-muted);
        line-height: 1.5;
      }
    `,
  ],
})
export class EmptyStateComponent {
  /** Which upload workflow this empty state belongs to. */
  readonly workflow = input<EmptyStateWorkflow>('quarterly');
}
