import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PresentationModeService {
  readonly active = signal(false);

  toggle(): void {
    this.active() ? this.exit() : this.enter();
  }

  enter(): void {
    this.active.set(true);
    document.documentElement.classList.add('presentation-mode');
    document.body.classList.add('presentation-mode');
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  exit(): void {
    this.active.set(false);
    document.documentElement.classList.remove('presentation-mode');
    document.body.classList.remove('presentation-mode');
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  }
}
