import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, UrlTree } from '@angular/router';
import { filter } from 'rxjs';
import { sectionOf } from './recent-sections.service';

const STORAGE_KEY = 'lastVisit';
/** Sections whose last page is not worth returning to. */
const IGNORED = new Set(['', 'about']);
/** Longest address kept, so an oversized link cannot fill the storage. */
const MAX_URL_LENGTH = 600;

/**
 * The last page opened in each section, as a path with its query (`/colors/inspector?c=9575cd`). The Dashboard uses it
 * to continue where the user stopped and to preview their last color, palette or search. Kept in local storage.
 */
@Injectable({ providedIn: 'root' })
export class LastVisitService {
  private readonly router = inject(Router);

  /** Section href to the last address opened in it. */
  readonly visits = signal<Readonly<Record<string, string>>>(this.read());

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe(event => this.record(event.urlAfterRedirects));
  }

  /** Where to send the user for a section: its last page, or the section itself when it has none. */
  treeFor(href: string): UrlTree {
    return this.router.parseUrl(this.visits()[href] ?? `/${href}`);
  }

  /** Query parameters of the section's last page. Empty when it has none. */
  paramsFor(href: string): Record<string, string> {
    const url = this.visits()[href];
    if (!url) {
      return {};
    }
    const params = this.router.parseUrl(url).queryParams;
    return Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  }

  /** Last path segment of the section's last page, for example the font in `/fonts/roboto`. */
  leafFor(href: string): string | null {
    const url = this.visits()[href];
    if (!url) {
      return null;
    }
    const segments = this.router.parseUrl(url).root.children['primary']?.segments ?? [];
    return segments.length > 1 ? segments[segments.length - 1].path : null;
  }

  private record(url: string): void {
    const section = sectionOf(url);
    if (IGNORED.has(section) || url.length > MAX_URL_LENGTH) {
      return;
    }
    const next = { ...this.visits(), [section]: url };
    this.visits.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: the pages last for this session only.
    }
  }

  private read(): Readonly<Record<string, string>> {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return {};
      }
      return Object.fromEntries(
        Object.entries(value).filter((entry): entry is [string, string] =>
          typeof entry[1] === 'string' && entry[1].startsWith('/') && entry[1].length <= MAX_URL_LENGTH)
      );
    } catch {
      return {};
    }
  }
}
