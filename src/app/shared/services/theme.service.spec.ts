import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

const KEYS = ['tuiDark', 'devThemeMode', 'devTheme'];

describe('ThemeService', () => {
  beforeEach(() => {
    KEYS.forEach(key => localStorage.removeItem(key));
    document.documentElement.classList.remove('dark-theme');
  });

  afterEach(() => {
    KEYS.forEach(key => localStorage.removeItem(key));
    document.documentElement.classList.remove('dark-theme');
  });

  it('toggles the dark class on <html> and persists the choice under the Taiga key', () => {
    const service = TestBed.inject(ThemeService);
    service.set('light');
    service.toggle();
    TestBed.flushEffects();
    expect(service.mode()).toBe('dark');
    expect(document.documentElement.classList.contains('dark-theme')).toBe(true);
    expect(localStorage.getItem('tuiDark')).toBe('true');

    service.toggle();
    TestBed.flushEffects();
    expect(document.documentElement.classList.contains('dark-theme')).toBe(false);
    expect(localStorage.getItem('tuiDark')).toBe('false');
  });

  it('migrates the saved mode from the previous key and removes it', () => {
    localStorage.setItem('devThemeMode', 'dark');
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('dark');
    expect(localStorage.getItem('devThemeMode')).toBeNull();
  });

  it('migrates the legacy dark theme key', () => {
    localStorage.setItem('devTheme', 'devdesign-dark-theme');
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('dark');
    expect(localStorage.getItem('devTheme')).toBeNull();
  });
});
