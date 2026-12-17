import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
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
    expect(fixture.nativeElement.querySelectorAll('article[tuiCardLarge]').length).toBe(4);
  });

  it('links each card to its section', () => {
    const hrefs = Array.from(fixture.nativeElement.querySelectorAll('footer a'), (a: unknown) =>
      (a as HTMLAnchorElement).getAttribute('href'));
    expect(hrefs).toEqual(['/icons', '/fonts', '/colors', '/about']);
  });
});
