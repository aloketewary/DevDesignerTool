import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { GlobalSearchService } from '../search/global-search.service';
import { RecentSectionsService } from '../shared/services/recent-sections.service';
import { UiService } from '../shared/services/ui.service';
import { DashboardComponent } from './dashboard.component';

const tabs = [
  { content: 'ICONS', href: 'icons', label: 'MAIN.TABS.ICON' },
  { content: 'FONTS', href: 'fonts', label: 'MAIN.TABS.FONT' },
  { content: 'COLORS', href: 'colors', label: 'MAIN.TABS.COLOR' },
  { content: 'ABOUT', href: 'about', label: 'MAIN.TABS.ABOUT' },
];

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const cardLinks = (): string[] => Array.from(host().querySelectorAll('.cards a.open'), a => a.getAttribute('href') ?? '');
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideTaiga(),
        {
          provide: UiService,
          useValue: {
            getMainTabs: () => of(tabs),
            getIconSearchIndex: () => of({ sets: [['lucide', 'Lucide']], names: { 'arrow-up': [0] } }),
            getFontsData: () => of([{ family: 'Roboto', category: 'sans-serif' }]),
            getAppStats: () => of({
              generatedFrom: [],
              version: '1.1.2',
              icons: { total: 1667, libraries: 2, listed: 3, sample: ['home', 'search'] },
              fonts: { families: 884, sample: ['Roboto'] },
              colors: { palettes: 19, swatches: [{ name: 'Red', hex: '#F44336' }] },
            }),
          },
        }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
  });

  it('renders one card per main section except About', () => {
    expect(host().querySelectorAll('article[tuiCardLarge]').length).toBe(3);
    expect(cardLinks()).not.toContain('/about');
  });

  it('has no figures strip, and lists recently opened sections as tiles to continue from', () => {
    expect(host().querySelector('.kpis')).toBeNull();
    expect(host().querySelector('.recent')).toBeNull();
    TestBed.inject(RecentSectionsService).recent.set(['fonts', 'icons', 'unknown']);
    fixture.detectChanges();
    const tiles = Array.from(host().querySelectorAll('a.recent-tile'), a => a.getAttribute('href'));
    expect(tiles).toEqual(['/fonts', '/icons']);
  });

  it('makes the whole card one link, numbers the cards, and drops the redundant Ready status', () => {
    const first = host().querySelector('article[tuiCardLarge]')!;
    expect(first.querySelectorAll('a').length).toBe(1);
    expect(first.querySelector('.shortcut')?.textContent?.trim()).toBe('1');
    expect(first.querySelector('.index')?.textContent?.trim()).toBe('01');
    expect(first.querySelector('.ready')).toBeNull();
    expect(first.querySelector('button')).toBeNull();
  });

  it('opens a card with its number key', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', cancelable: true }));
    expect(navigate).toHaveBeenCalledWith('/fonts');
  });

  it('links each card to its section', () => {
    expect(cardLinks()).toEqual(['/icons', '/fonts', '/colors']);
  });

  it('has no search field of its own, because the header search covers every tool', () => {
    expect(host().querySelector('input')).toBeNull();
    expect(host().querySelector('[role="search"]')).toBeNull();
  });

  it('opens the global search from the slash key, but not while typing in a field', () => {
    const open = spyOn(TestBed.inject(GlobalSearchService), 'open');
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
    expect(open).not.toHaveBeenCalled();
    field.remove();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', cancelable: true }));
    expect(open).toHaveBeenCalledWith('all');
  });

  it('shows an empty state when the tool list cannot be loaded', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]), provideTranslateService(), provideTaiga(),
        { provide: UiService, useValue: { getMainTabs: () => of([]), getAppStats: () => of(null) } }
      ]
    });
    const empty = TestBed.createComponent(DashboardComponent);
    empty.detectChanges();
    expect(empty.nativeElement.querySelector('app-state-message')).not.toBeNull();
    expect(empty.nativeElement.querySelectorAll('article[tuiCardLarge]').length).toBe(0);
  });
});
