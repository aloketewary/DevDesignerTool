import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RecentSectionsService, sectionOf } from './recent-sections.service';

describe('sectionOf', () => {
  it('returns the first path segment', () => {
    expect(sectionOf('/colors/inspector?x=1')).toBe('colors');
    expect(sectionOf('/icons')).toBe('icons');
  });

  it('returns an empty string for the dashboard', () => {
    expect(sectionOf('/')).toBe('');
  });
});

describe('RecentSectionsService', () => {
  beforeEach(() => {
    localStorage.removeItem('recentSections');
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
  });

  afterEach(() => localStorage.removeItem('recentSections'));

  it('keeps the most recent sections first, without duplicates, up to four', async () => {
    const service = TestBed.inject(RecentSectionsService);
    const router = TestBed.inject(Router);
    for (const url of ['/icons', '/fonts', '/icons', '/colors', '/about', '/fonts']) {
      await router.navigateByUrl(url).catch(() => undefined);
      service.recent();
    }
    expect(service.recent()).toEqual(['fonts', 'about', 'colors', 'icons']);
    expect(JSON.parse(localStorage.getItem('recentSections') ?? '[]')).toEqual(['fonts', 'about', 'colors', 'icons']);
  });
});
