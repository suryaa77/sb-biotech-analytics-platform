import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [MatCardModule, MatIconModule, MatButtonModule, RouterLink],
  template: `
    <mat-card class="empty-state">
      <div class="empty-icon">
        <mat-icon>analytics</mat-icon>
      </div>
      <h3>No Data Available</h3>
      <p>Upload your Excel files to unlock executive dashboards and business insights.</p>
      <button mat-flat-button color="primary" routerLink="/upload">
        <mat-icon>upload_file</mat-icon>
        Upload Data
      </button>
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
export class EmptyStateComponent {}
