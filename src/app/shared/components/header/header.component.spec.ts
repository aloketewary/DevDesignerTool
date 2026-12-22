import { BreakpointObserver } from '@angular/cdk/layout';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga, TuiRoot } from '@taiga-ui/core';
import { of } from 'rxjs';
import { ThemeService } from '../../services/theme.service';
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

  beforeEach(async () => {
    localStorage.removeItem('tuiDark');
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([{ path: 'icons', component: BlankComponent }, { path: 'colors', component: BlankComponent }, { path: 'json/:tool', component: BlankComponent }]),
        provideTaiga(),
        provideTranslateService(),
        { provide: UiService, useValue: { getMainTabs: () => of(tabs) } },
        // The menu button and drawer only render on small screens, so these tests pin the viewport to small.
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: true, breakpoints: {} }) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    header = fixture.debugElement.query(By.directive(HeaderComponent)).componentInstance;
  });

  afterEach(() => localStorage.removeItem('tuiDark'));

  it('renders the app bar with a menu button', () => {
    expect(fixture.nativeElement.querySelector('tui-app-bar')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button[aria-label="APP.HEADER.MENU"]')).toBeTruthy();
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
  it('switches the theme through the shared ThemeService', () => {
    const theme = TestBed.inject(ThemeService);
    theme.set('light');
    expect(theme.mode()).toBe('light');
    const button = fixture.nativeElement.querySelector('button[aria-label="APP.HEADER.THEME"]') as HTMLButtonElement;
    button.click();
    expect(theme.mode()).toBe('dark');
  });
});
