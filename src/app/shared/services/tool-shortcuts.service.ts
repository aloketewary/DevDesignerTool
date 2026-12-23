import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ToolRef, toolPathOf, toolRef } from '../utils/tool-nav';

const FAVORITES_KEY = 'favoriteTools';
const RECENT_KEY = 'recentTools';
const MAX_RECENT = 8;

/**
 * The tools the user pinned and the tools opened last, by page (`/text/jwt`). Both lists are kept in local storage
 * and never leave the browser. A stored path that is no longer a tool page is dropped when read.
 */
@Injectable({ providedIn: 'root' })
export class ToolShortcutsService {
  private readonly router = inject(Router);

  /** Pinned tool paths, in the order they were pinned. */
  readonly favorites = signal<readonly string[]>(read(FAVORITES_KEY));
  /** Opened tool paths, most recent first. Includes pinned tools. */
  readonly recent = signal<readonly string[]>(read(RECENT_KEY).slice(0, MAX_RECENT));
  /** The tool page being shown, or null on any other page. */
  readonly currentTool = signal<string | null>(toolPathOf(this.router.url));

  readonly pinned = computed<ToolRef[]>(() => refs(this.favorites()));
  /** Recently opened tools that are not pinned, so a tool never appears twice in one list. */
  readonly recents = computed<ToolRef[]>(() => refs(this.recent().filter(path => !this.favorites().includes(path))));

  constructor() {
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      takeUntilDestroyed()
    ).subscribe(event => {
      const path = toolPathOf(event.urlAfterRedirects);
      this.currentTool.set(path);
      if (path) {
        this.record(path);
      }
    });
  }

  has(path: string): boolean {
    return this.favorites().includes(path);
  }

  /** Pins a tool that is not pinned, and unpins one that is. Paths that are not tool pages are ignored. */
  toggle(path: string): void {
    if (!toolRef(path)) {
      return;
    }
    const next = this.has(path) ? this.favorites().filter(item => item !== path) : [...this.favorites(), path];
    this.favorites.set(next);
    write(FAVORITES_KEY, next);
  }

  private record(path: string): void {
    const next = [path, ...this.recent().filter(item => item !== path)].slice(0, MAX_RECENT);
    this.recent.set(next);
    write(RECENT_KEY, next);
  }
}

function refs(paths: readonly string[]): ToolRef[] {
  return paths.map(toolRef).filter((item): item is ToolRef => item !== null);
}

function read(key: string): readonly string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    const paths = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && toolRef(item) !== null) : [];
    return [...new Set(paths)];
  } catch {
    return [];
  }
}

function write(key: string, value: readonly string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: the list lasts for this session only.
  }
}
