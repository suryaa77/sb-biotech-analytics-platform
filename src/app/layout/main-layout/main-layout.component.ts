import { DecimalPipe } from '@angular/common';
import { Component, HostListener, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DataStoreService } from '../../core/services/data-store.service';
import { PresentationModeService } from '../../core/services/presentation-mode.service';
import { SidebarService } from '../../core/services/sidebar.service';
import { GlobalHeaderComponent } from '../../shared/components/global-header/global-header.component';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
  badge?: string;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    DecimalPipe,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    GlobalHeaderComponent,
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  readonly store = inject(DataStoreService);
  readonly presentation = inject(PresentationModeService);
  readonly sidebar = inject(SidebarService);

  readonly navSections: NavSection[] = [
    {
      items: [
        { label: 'Dashboard', icon: 'dashboard', route: '/dashboard' },
        { label: 'Upload Data', icon: 'upload_file', route: '/upload' },
        { label: 'Import Summary', icon: 'summarize', route: '/summary' },
      ],
    },
    {
      title: 'Performance',
      items: [
        { label: 'Employees', icon: 'groups', route: '/employees' },
        { label: 'Dealers', icon: 'store', route: '/dealers' },
        { label: 'Collections', icon: 'payments', route: '/collections' },
      ],
    },
    {
      title: 'Risk & Inventory',
      items: [
        { label: 'Aging Analysis', icon: 'schedule', route: '/aging' },
        { label: 'Stock Position', icon: 'inventory_2', route: '/stock' },
      ],
    },
    {
      title: 'Intelligence',
      items: [
        { label: 'Business Insights', icon: 'insights', route: '/insights' },
        { label: 'Reports', icon: 'description', route: '/reports' },
        { label: 'Settings', icon: 'settings', route: '/settings' },
      ],
    },
  ];

  toggleSidebar(): void {
    this.sidebar.toggle();
  }

  getDataRowCount(): number {
    return this.store.data().sales.length;
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.presentation.active()) {
      this.presentation.exit();
    }
    if ((event.key === 'p' || event.key === 'P') && event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      this.presentation.toggle();
    }
  }
}
