import { computed, Injectable, signal } from '@angular/core';
import { decodeScheme, GeneratedScheme } from '../../colors/utils/palette-generator';
import { validateInlineSvg } from '../../icons/utils/icon-adapters';

const STORAGE_KEY = 'project';
/** Most icons a project keeps, so the saved value stays small. */
export const MAX_PROJECT_ICONS = 24;
const SVG_VIEW_BOX = /^0 0 \d+ \d+$/;

/** One icon the reader added to the project. It carries its own SVG so no catalog has to load to show or export it. */
export interface ProjectIcon {
  /** Catalog entry id, `${collectionId}:${sourceId}`. */
  readonly id: string;
  /** Source identifier of the icon, for example `arrow_back`. Used in file names. */
  readonly name: string;
  readonly libraryName: string;
  readonly svg: string;
  /** Whether the collection's verified license record allows SVG export. Only these go into the kit's files. */
  readonly exportable: boolean;
}

/** What the reader has chosen so far. Each tool reads it as a starting point and the Kit writes it back. */
export interface Project {
  /** The palette as the `?p=` text used by the Palette and Handoff links, or null. */
  readonly palette: string | null;
  /** Font family name, or null. Used for body text. */
  readonly font: string | null;
  /** Optional second family for headings, or null to use `font` everywhere. */
  readonly headingFont: string | null;
  /** Icons added from the Icons screen, oldest first. */
  readonly icons: readonly ProjectIcon[];
}

const EMPTY: Project = { palette: null, font: null, headingFont: null, icons: [] };

function isProjectIcon(value: unknown): value is ProjectIcon {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const { id, name, libraryName, svg, exportable } = value as Record<string, unknown>;
  return typeof id === 'string' && /^[\w.-]+:[\w.-]+$/.test(id)
    && typeof name === 'string' && /^[\w.-]+$/.test(name)
    && typeof libraryName === 'string'
    && typeof exportable === 'boolean'
    && typeof svg === 'string' && validateInlineSvg(svg, SVG_VIEW_BOX) === null;
}

/**
 * The reader's current project: a palette, one or two fonts and a few icons that follow them between Colors, Fonts,
 * Icons, Palette, Kit and the dashboard. It lives in this browser's local storage and is never sent anywhere.
 * Saved icon markup is checked again on read, because it is later rendered as trusted SVG.
 */
@Injectable({ providedIn: 'root' })
export class ProjectService {
  readonly project = signal<Project>(this.read());
  readonly scheme = computed<GeneratedScheme | null>(() => decodeScheme(this.project().palette));
  readonly isEmpty = computed(() => {
    const { palette, font, headingFont, icons } = this.project();
    return !palette && !font && !headingFont && icons.length === 0;
  });

  setPalette(palette: string | null): void {
    this.update({ ...this.project(), palette: palette && decodeScheme(palette) ? palette : null });
  }

  setFont(font: string | null): void {
    this.update({ ...this.project(), font: font?.trim() || null });
  }

  setHeadingFont(font: string | null): void {
    this.update({ ...this.project(), headingFont: font?.trim() || null });
  }

  hasIcon(id: string): boolean {
    return this.project().icons.some(icon => icon.id === id);
  }

  /** Adds the icon, or removes it when it is already there. Returns false when the project is full or the icon is invalid. */
  toggleIcon(icon: ProjectIcon): boolean {
    const icons = this.project().icons;
    if (icons.some(item => item.id === icon.id)) {
      this.update({ ...this.project(), icons: icons.filter(item => item.id !== icon.id) });
      return true;
    }
    if (icons.length >= MAX_PROJECT_ICONS || !isProjectIcon(icon)) {
      return false;
    }
    this.update({ ...this.project(), icons: [...icons, icon] });
    return true;
  }

  removeIcon(id: string): void {
    this.update({ ...this.project(), icons: this.project().icons.filter(icon => icon.id !== id) });
  }

  clear(): void {
    this.update(EMPTY);
  }

  private update(next: Project): void {
    this.project.set(next);
    try {
      if (next.palette || next.font || next.headingFont || next.icons.length) {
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
        const { palette, font, headingFont, icons } = value as Record<string, unknown>;
        return {
          palette: typeof palette === 'string' && decodeScheme(palette) ? palette : null,
          font: typeof font === 'string' && font.trim() ? font : null,
          headingFont: typeof headingFont === 'string' && headingFont.trim() ? headingFont : null,
          icons: Array.isArray(icons) ? icons.filter(isProjectIcon).slice(0, MAX_PROJECT_ICONS) : []
        };
      }
    } catch {
      // Unreadable value: start without a project.
    }
    return EMPTY;
  }
}
