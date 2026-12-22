import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationSkipped, NavigationStart, Router } from '@angular/router';

/** Work shorter than this shows no bar, so quick loads do not flash. */
export const LOADING_DELAY_MS = 200;

/**
 * Tracks what the app is waiting for: HTTP requests and route changes, which include lazy route code. `visible` turns
 * on once the wait has lasted `LOADING_DELAY_MS`, and off as soon as it ends.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly requests = signal(0);
  private readonly navigating = signal(false);
  readonly busy = computed(() => this.requests() > 0 || this.navigating());
  private readonly shown = signal(false);
  readonly visible = this.shown.asReadonly();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe(event => {
        if (event instanceof NavigationStart) {
          this.navigating.set(true);
        } else if (event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError || event instanceof NavigationSkipped) {
          this.navigating.set(false);
        }
      });
    inject(DestroyRef).onDestroy(() => this.clear());
    effect(() => {
      const busy = this.busy();
      untracked(() => {
        if (!busy) {
          this.clear();
          this.shown.set(false);
        } else if (this.timer === null && !this.shown()) {
          this.timer = setTimeout(() => {
            this.timer = null;
            this.shown.set(true);
          }, LOADING_DELAY_MS);
        }
      });
    });
  }

  begin(): void {
    this.requests.update(count => count + 1);
  }

  end(): void {
    this.requests.update(count => Math.max(0, count - 1));
  }

  private clear(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
