import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'aqua-sidebar-expanded';

@Injectable({ providedIn: 'root' })
export class SidebarService {
  readonly expanded = signal(this.readStored());

  toggle(): void {
    this.expanded.update((v) => {
      const next = !v;
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }

  collapse(): void {
    this.expanded.set(false);
    localStorage.setItem(STORAGE_KEY, 'false');
  }

  private readStored(): boolean {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  }
}
