import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

const STORAGE_KEY = 'recentSections';
const MAX_RECENT = 4;

/** Remembers the last sections the user opened, from any navigation (sidebar, drawer, cards, shortcuts). */
@Injectable({ providedIn: 'root' })
export class RecentSectionsService {
  private readonly router = inject(Router);

  /** Most recent first; section hrefs such as "icons" or "colors". */
  readonly recent = signal<readonly string[]>(this.read());

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe(event => this.record(sectionOf(event.urlAfterRedirects)));
  }

  private record(href: string): void {
    if (!href) {
      return;
    }
    const next = [href, ...this.recent().filter(item => item !== href)].slice(0, MAX_RECENT);
    this.recent.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: the list lasts for this session only.
    }
  }

  private read(): readonly string[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT)
        : [];
    } catch {
      return [];
    }
  }
}

/** First path segment of a URL: "/colors/inspector?x=1" gives "colors"; the dashboard gives "". */
export function sectionOf(url: string): string {
  return url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
}
