import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'favoriteSections';

/** The tools the user pinned on the Dashboard, in the order they were pinned. Kept in local storage. */
@Injectable({ providedIn: 'root' })
export class FavoriteSectionsService {
  /** Section hrefs such as "icons" or "colors". */
  readonly favorites = signal<readonly string[]>(this.read());

  has(href: string): boolean {
    return this.favorites().includes(href);
  }

  /** Pins a section that is not pinned, and unpins one that is. */
  toggle(href: string): void {
    const next = this.has(href) ? this.favorites().filter(item => item !== href) : [...this.favorites(), href];
    this.favorites.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage unavailable: the pins last for this session only.
    }
  }

  private read(): readonly string[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }
}
