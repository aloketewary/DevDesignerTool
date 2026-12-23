import { BreakpointObserver } from '@angular/cdk/layout';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga, TuiRoot } from '@taiga-ui/core';
import { of } from 'rxjs';
import { ThemeService } from '../../services/theme.service';
import { ToolShortcutsService } from '../../services/tool-shortcuts.service';
import { UiService } from '../../services/ui.service';
import { HeaderComponent } from './header.component';

@Component({ template: '', standalone: true })
class BlankComponent { }

@Component({
  imports: [HeaderComponent, TuiRoot],
  template: '<tui-root><app-header></app-header></tui-root>',
})
class HostComponent { }

const tabs = [
  { content: 'ICONS', href: 'icons', label: 'MAIN.TABS.ICON' },
  { content: 'COLORS', href: 'colors', label: 'MAIN.TABS.COLOR' },
  { content: 'JSON', href: 'json', label: 'MAIN.TABS.JSON' }
];

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let header: HeaderComponent;
  let smallScreen: boolean;

  beforeEach(async () => {
    smallScreen = true;
    localStorage.removeItem('tuiDark');
    localStorage.removeItem('favoriteTools');
    localStorage.removeItem('recentTools');
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([{ path: 'icons', component: BlankComponent }, { path: 'colors', component: BlankComponent }, { path: 'json/:tool', component: BlankComponent }]),
        provideTaiga(),
        provideTranslateService(),
        { provide: UiService, useValue: { getMainTabs: () => of(tabs) } },
        // These tests control the viewport breakpoint without a browser resize.
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: smallScreen, breakpoints: {} }) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    header = fixture.debugElement.query(By.directive(HeaderComponent)).componentInstance;
  });

  afterEach(() => {
    localStorage.removeItem('tuiDark');
    localStorage.removeItem('favoriteTools');
    localStorage.removeItem('recentTools');
  });

  it('renders the app bar with a menu button', () => {
    expect(fixture.nativeElement.querySelector('tui-app-bar')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button[aria-label="APP.HEADER.MENU"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button[aria-label="SEARCH.OPEN"]')).toBeTruthy();
  });

  it('uses the visible search text as its desktop accessible name', () => {
    fixture.destroy();
    smallScreen = false;
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('button.search-trigger') as HTMLButtonElement;
    expect(search.getAttribute('aria-label')).toBe(
      search.querySelector('.search-text')?.textContent?.trim() + ' ' + search.querySelector('.shortcut')?.textContent?.trim()
    );
  });

  it('keeps the drawer closed until the menu button opens it', () => {
    expect(document.querySelector('nav[tuiNavigationNav]')).toBeNull();
    header['open'].set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(document.querySelectorAll('nav[tuiNavigationNav] a').length).toBe(2);
    header['open'].set(false);
    fixture.detectChanges();
  });

  it('lists a section\'s tools in the drawer once the section is unfolded', () => {
    header['open'].set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    const toggle = () => document.querySelector<HTMLButtonElement>('nav[tuiNavigationNav] button[aria-controls="drawer-menu-json"]')!;
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('a[href="/json/format"]')).toBeNull();
    toggle().click();
    fixture.detectChanges();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('a[href="/json/format"]')).not.toBeNull();
    header['open'].set(false);
    fixture.detectChanges();
  });
  it('lists pinned tools at the top of the drawer, and closes the drawer when one is chosen', () => {
    const shortcuts = TestBed.inject(ToolShortcutsService);
    header['open'].set(true);
    fixture.detectChanges();
    TestBed.flushEffects();
    expect(document.querySelector('nav[tuiNavigationNav] a[href="/text/jwt"]')).toBeNull();
    shortcuts.toggle('/text/jwt');
    fixture.detectChanges();
    const links = Array.from(document.querySelectorAll('nav[tuiNavigationNav] a'), node => node.getAttribute('href'));
    expect(links[0]).toBe('/text/jwt');
    expect(document.querySelector('nav[tuiNavigationNav] .group-label')?.textContent?.trim()).toBe('NAV.GROUP.PINNED');
    document.querySelector<HTMLAnchorElement>('nav[tuiNavigationNav] a[href="/text/jwt"]')!.click();
    fixture.detectChanges();
    expect(header['open']()).toBeFalse();
  });
  it('switches the theme through the shared ThemeService', () => {
    const theme = TestBed.inject(ThemeService);
    theme.set('light');
    expect(theme.mode()).toBe('light');
    const button = fixture.nativeElement.querySelector('button[aria-label="APP.HEADER.THEME"]') as HTMLButtonElement;
    button.click();
    expect(theme.mode()).toBe('dark');
  });
});
