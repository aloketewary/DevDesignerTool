import { BreakpointObserver } from '@angular/cdk/layout';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga, TuiRoot } from '@taiga-ui/core';
import { of } from 'rxjs';
import { ToolShortcutsService } from '../../services/tool-shortcuts.service';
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
    localStorage.clear();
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
      NAV: { GROUP: { PINNED: 'Pinned', ASSETS: 'Assets', BUILD: 'Build', TOOLS: 'Tools', MORE: 'More' } }
    });
    TestBed.inject(TranslateService).use('en');
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('lists sections under labelled groups in a fixed order', () => {
    const labels = Array.from(el().querySelectorAll('.group-label'), node => node.textContent?.trim());
    expect(labels).toEqual(['Assets', 'Build', 'Tools', 'More']);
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
  it('lists the AI tools under a parent that unfolds, in two captions, like the other tool sections', async () => {
    const parent = () => Array.from(el().querySelectorAll('button[tuiAsideItem]')).find(node => node.textContent?.includes('MAIN.TABS.ai'))!;
    expect(parent()).toBeTruthy();
    expect(parent().getAttribute('aria-expanded')).not.toBe('true');
    const aiLinks = () => Array.from(el().querySelectorAll('a[tuiAsideItem]'), node => node.getAttribute('href')).filter(href => href?.startsWith('/ai/'));
    await TestBed.inject(Router).navigateByUrl('/ai/prompt');
    fixture.detectChanges();
    expect(parent().getAttribute('aria-expanded')).toBe('true');
    expect(aiLinks()).toEqual(['/ai/prompt', '/ai/structured', '/ai/mcp', '/ai/tokens', '/ai/context', '/ai/window', '/ai/chunks']);
    const captions = Array.from(el().querySelectorAll('.sub-label'), node => node.textContent?.trim()).filter(text => text?.startsWith('TEXT.GROUP.AI_'));
    expect(captions).toEqual(['TEXT.GROUP.AI_BUILD', 'TEXT.GROUP.AI_MEASURE']);
  });
  it('shows the AI parent beside the JSON parent, both under the Tools caption', () => {
    const parents = Array.from(el().querySelectorAll('button[tuiAsideItem]'), node => node.textContent?.trim()).filter(text => text?.startsWith('MAIN.TABS.'));
    expect(parents).toEqual(['MAIN.TABS.ai', 'MAIN.TABS.json']);
    const labels = Array.from(el().querySelectorAll('.group-label'), node => node.textContent?.trim());
    expect(labels).not.toContain('AI');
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
    expect(el().querySelectorAll('hr.group-rule').length).toBe(4);
    expect(el().querySelector('.version')).toBeNull();
  });

  it('shows no Pinned group until a tool is pinned', () => {
    expect(Array.from(el().querySelectorAll('.group-label'), node => node.textContent?.trim())).not.toContain('Pinned');
  });
  it('lists pinned tools under a Pinned caption right after Dashboard, and drops them when unpinned', () => {
    const shortcuts = TestBed.inject(ToolShortcutsService);
    shortcuts.toggle('/text/jwt');
    shortcuts.toggle('/devops/cidr');
    fixture.detectChanges();
    const labels = Array.from(el().querySelectorAll('.group-label'), node => node.textContent?.trim());
    expect(labels[0]).toBe('Pinned');
    const hrefs = Array.from(el().querySelectorAll('a[tuiAsideItem]'), node => node.getAttribute('href'));
    expect(hrefs.slice(0, 3)).toEqual(['/', '/text/jwt', '/devops/cidr']);
    shortcuts.toggle('/text/jwt');
    fixture.detectChanges();
    expect(Array.from(el().querySelectorAll('a[tuiAsideItem]'), node => node.getAttribute('href')).slice(0, 2)).toEqual(['/', '/devops/cidr']);
  });
  it('shows a rule for the pinned tools when collapsed', () => {
    TestBed.inject(ToolShortcutsService).toggle('/text/jwt');
    fixture.detectChanges();
    el().querySelector<HTMLButtonElement>('footer button')!.click();
    fixture.detectChanges();
    expect(el().querySelectorAll('hr.group-rule').length).toBe(5);
    expect(el().querySelector('a[tuiAsideItem][href="/text/jwt"]')).not.toBeNull();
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
