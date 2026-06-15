import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { DataStoreService } from '../../../core/services/data-store.service';
import { PresentationModeService } from '../../../core/services/presentation-mode.service';
import { ThemeService } from '../../../core/services/theme.service';

@Component({
  selector: 'app-global-header',
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    RouterLink,
  ],
  templateUrl: './global-header.component.html',
  styleUrl: './global-header.component.scss',
})
export class GlobalHeaderComponent {
  readonly store = inject(DataStoreService);
  readonly presentation = inject(PresentationModeService);
  readonly theme = inject(ThemeService);

  togglePresentation(): void {
    this.presentation.toggle();
  }
}
