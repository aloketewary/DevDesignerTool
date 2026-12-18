import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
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
  const cardLinks = (): string[] => Array.from(host().querySelectorAll('footer a'), a => a.getAttribute('href') ?? '');
  const searchBox = (): HTMLInputElement => host().querySelector<HTMLInputElement>('input[type="search"]')!;

  function type(value: string): void {
    searchBox().value = value;
    searchBox().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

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

  it('renders one card per main section', () => {
    expect(host().querySelectorAll('article[tuiCardLarge]').length).toBe(4);
  });

  it('links each card to its section', () => {
    expect(cardLinks()).toEqual(['/icons', '/fonts', '/colors', '/about']);
  });

  it('filters the cards as the user types', () => {
    type('font');
    expect(cardLinks()).toEqual(['/fonts']);
    expect(host().querySelector('.results')?.getAttribute('aria-live')).toBe('polite');
  });

  it('shows an empty state with a way to clear the search', () => {
    type('zzz-no-match');
    expect(host().querySelectorAll('article[tuiCardLarge]').length).toBe(0);
    expect(host().querySelector('app-state-message')).toBeTruthy();

    host().querySelector<HTMLButtonElement>('app-state-message button')?.click();
    fixture.detectChanges();
    expect(searchBox().value).toBe('');
    expect(host().querySelectorAll('article[tuiCardLarge]').length).toBe(4);
  });

  it('focuses the search field when the slash key is pressed outside an input', () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' }));
    expect(document.activeElement).toBe(searchBox());
  });
});
