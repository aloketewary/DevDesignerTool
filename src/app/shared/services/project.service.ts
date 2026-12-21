import { computed, Injectable, signal } from '@angular/core';
import { decodeScheme, GeneratedScheme } from '../../colors/utils/palette-generator';

const STORAGE_KEY = 'project';

/** What the reader has chosen so far. Each tool reads it as a starting point and the Kit writes it back. */
export interface Project {
  /** The palette as the `?p=` text used by the Palette and Handoff links, or null. */
  readonly palette: string | null;
  /** Font family name, or null. Used for body text. */
  readonly font: string | null;
  /** Optional second family for headings, or null to use `font` everywhere. */
  readonly headingFont: string | null;
}

const EMPTY: Project = { palette: null, font: null, headingFont: null };

/**
 * The reader's current project: one palette and one font that follow them between Colors, Fonts, Palette, Kit and
 * the dashboard. It lives in this browser's local storage and is never sent anywhere.
 */
@Injectable({ providedIn: 'root' })
export class ProjectService {
  readonly project = signal<Project>(this.read());
  readonly scheme = computed<GeneratedScheme | null>(() => decodeScheme(this.project().palette));
  readonly isEmpty = computed(() => !this.project().palette && !this.project().font && !this.project().headingFont);

  setPalette(palette: string | null): void {
    this.update({ ...this.project(), palette: palette && decodeScheme(palette) ? palette : null });
  }

  setFont(font: string | null): void {
    this.update({ ...this.project(), font: font?.trim() || null });
  }

  setHeadingFont(font: string | null): void {
    this.update({ ...this.project(), headingFont: font?.trim() || null });
  }
  clear(): void {
    this.update(EMPTY);
  }

  private update(next: Project): void {
    this.project.set(next);
    try {
      if (next.palette || next.font || next.headingFont) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Storage unavailable: the project lasts for this session only.
    }
  }

  private read(): Project {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (value && typeof value === 'object') {
        const { palette, font, headingFont } = value as Record<string, unknown>;
        return {
          palette: typeof palette === 'string' && decodeScheme(palette) ? palette : null,
          font: typeof font === 'string' && font.trim() ? font : null,
          headingFont: typeof headingFont === 'string' && headingFont.trim() ? headingFont : null
        };
      }
    } catch {
      // Unreadable value: start without a project.
    }
    return EMPTY;
  }
}
