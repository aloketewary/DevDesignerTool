import { BreakpointObserver } from '@angular/cdk/layout';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga, TuiRoot } from '@taiga-ui/core';
import { of } from 'rxjs';
import { UiService } from '../../services/ui.service';
import { SidebarComponent } from './sidebar.component';

@Component({ template: '', standalone: true })
class BlankComponent { }

@Component({ imports: [SidebarComponent, TuiRoot], template: '<tui-root><app-sidebar /></tui-root>' })
class HostComponent { }

const tab = (href: string) => ({ href, label: `MAIN.TABS.${href}`, content: href });

describe('SidebarComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const el = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter(['icons', 'kit', 'ai/:tool', 'json/:tool', 'about'].map(path => ({ path, component: BlankComponent })).concat([{ path: '', component: BlankComponent }])),
        provideTaiga(),
        provideTranslateService(),
        { provide: UiService, useValue: { getMainTabs: () => of(['icons', 'kit', 'ai', 'json', 'about'].map(tab)) } },
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: true, breakpoints: {} }) } }
      ]
    }).compileComponents();
    TestBed.inject(TranslateService).setTranslation('en', {
      NAV: { GROUP: { ASSETS: 'Assets', BUILD: 'Build', AI: 'AI', TOOLS: 'Tools', MORE: 'More' } }
    });
    TestBed.inject(TranslateService).use('en');
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('lists sections under labelled groups in a fixed order', () => {
    const labels = Array.from(el().querySelectorAll('.group-label'), node => node.textContent?.trim());
    expect(labels).toEqual(['Assets', 'Build', 'AI', 'Tools', 'More']);
    const hrefs = Array.from(el().querySelectorAll('a[tuiAsideItem]'), node => node.getAttribute('href'));
    expect(hrefs.filter(href => !href?.startsWith('/json/') && !href?.startsWith('/ai/'))).toEqual(['/', '/icons', '/kit', '/about']);
  });
  it('lists the JSON tools under a parent that is not a link', () => {
    const parent = Array.from(el().querySelectorAll('button[tuiAsideItem]')).find(node => node.textContent?.includes('MAIN.TABS.json'));
    expect(parent).toBeTruthy();
    const links = Array.from(el().querySelectorAll('a[tuiAsideItem]'), node => node.getAttribute('href'));
    expect(links).toContain('/json/format');
    expect(links).toContain('/json/mock');
    expect(links).not.toContain('/json');
  });
  it('lists the AI tools directly under the AI caption, with no parent to unfold', () => {
    const links = Array.from(el().querySelectorAll('a[tuiAsideItem]'), node => node.getAttribute('href')).filter(href => href?.startsWith('/ai/'));
    expect(links).toEqual(['/ai/prompt', '/ai/structured', '/ai/tokens', '/ai/context']);
    const parents = Array.from(el().querySelectorAll('button[tuiAsideItem]')).filter(node => node.textContent?.includes('MAIN.TABS.ai'));
    expect(parents.length).toBe(0);
  });
  it('unfolds the section of the current page and folds the other', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/json/yaml');
    fixture.detectChanges();
    const parent = () => Array.from(el().querySelectorAll('button[tuiAsideItem]')).find(node => node.textContent?.includes('MAIN.TABS.json'))!;
    expect(parent().getAttribute('aria-expanded')).toBe('true');
    await router.navigateByUrl('/icons');
    fixture.detectChanges();
    expect(parent().getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the app version and swaps the group labels for rules when collapsed', async () => {
    expect(el().querySelector('.version')?.textContent).toMatch(/^v\d/);
    el().querySelector<HTMLButtonElement>('footer button')!.click();
    fixture.detectChanges();
    expect(el().querySelectorAll('.group-label').length).toBe(0);
    expect(el().querySelectorAll('hr.group-rule').length).toBe(5);
    expect(el().querySelector('.version')).toBeNull();
  });

  it('marks Dashboard active only on the home page', async () => {
    const router = TestBed.inject(Router);
    const active = () => el().querySelector('a[tuiAsideItem][href="/"]')?.classList.contains('_active') ?? false;
    await router.navigateByUrl('/');
    fixture.detectChanges();
    const onHome = active();
    await router.navigateByUrl('/icons');
    fixture.detectChanges();
    expect(active()).toBeFalse();
    expect(onHome).toBeTrue();
  });
});
