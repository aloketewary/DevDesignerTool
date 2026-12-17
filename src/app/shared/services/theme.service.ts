import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable } from '@angular/core';
import { TUI_DARK_MODE } from '@taiga-ui/core';

export type ThemeMode = 'light' | 'dark';

const TAIGA_STORAGE_KEY = 'tuiDark';
const LEGACY_STORAGE_KEY = 'devThemeMode';
const LEGACY_THEME_KEY = 'devTheme';
const LEGACY_DARK_VALUE = 'devdesign-dark-theme';
// Material pages still read this class until they are migrated to Taiga.
const DARK_CLASS = 'dark-theme';

/**
 * Taiga owns the dark-mode state (TUI_DARK_MODE, persisted as "tuiDark").
 * This service exposes it to the app and keeps the Material dark class in sync.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly dark = inject(TUI_DARK_MODE);

  readonly mode = computed<ThemeMode>(() => (this.dark() ? 'dark' : 'light'));

  constructor() {
    this.migrateLegacyMode();
    effect(() => {
      this.document.documentElement.classList.toggle(DARK_CLASS, this.dark());
    });
  }

  toggle(): void {
    this.set(this.mode() === 'dark' ? 'light' : 'dark');
  }

  set(mode: ThemeMode): void {
    // The Taiga token persists the choice itself.
    this.dark.set(mode === 'dark');
  }

  /** Copies a theme saved by the previous implementation, once, when Taiga has no saved choice. */
  private migrateLegacyMode(): void {
    try {
      if (localStorage.getItem(TAIGA_STORAGE_KEY) !== null) {
        return;
      }
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      const legacyDark = localStorage.getItem(LEGACY_THEME_KEY) === LEGACY_DARK_VALUE;
      if (legacy === 'light' || legacy === 'dark') {
        this.dark.set(legacy === 'dark');
      } else if (legacyDark) {
        this.dark.set(true);
      }
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(LEGACY_THEME_KEY);
    } catch {
      // Storage unavailable (private mode): the system preference applies for this session.
    }
  }
}
