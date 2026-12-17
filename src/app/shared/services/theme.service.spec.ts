import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.removeItem('devThemeMode');
    localStorage.removeItem('devTheme');
    document.documentElement.classList.remove('dark-theme');
  });

  afterEach(() => {
    localStorage.removeItem('devThemeMode');
    localStorage.removeItem('devTheme');
    document.documentElement.classList.remove('dark-theme');
  });

  it('toggles the dark class on <html> and persists the choice', () => {
    const service = TestBed.inject(ThemeService);
    service.set('light');
    service.toggle();
    expect(service.mode()).toBe('dark');
    expect(document.documentElement.classList.contains('dark-theme')).toBe(true);
    expect(localStorage.getItem('devThemeMode')).toBe('dark');
    service.toggle();
    expect(document.documentElement.classList.contains('dark-theme')).toBe(false);
    expect(localStorage.getItem('devThemeMode')).toBe('light');
  });

  it('migrates the legacy dark theme key', () => {
    localStorage.setItem('devTheme', 'devdesign-dark-theme');
    const service = TestBed.inject(ThemeService);
    expect(service.mode()).toBe('dark');
  });
});
