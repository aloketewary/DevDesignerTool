import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ToolTabGroup, ToolTabsComponent } from './tool-tabs.component';

@Component({ template: '' })
class BlankComponent {}

const GROUPS: readonly ToolTabGroup[] = [
  { labelKey: 'G.ONE', tabs: [{ id: 'a', labelKey: 'T.A', icon: '@tui.braces', link: '/x/a' }, { id: 'b', labelKey: 'T.B', icon: '@tui.link', link: '/x/b' }] },
  { labelKey: 'G.TWO', tabs: [{ id: 'c', labelKey: 'T.C', icon: '@tui.hash', link: '/x/c' }] },
];

describe('ToolTabsComponent', () => {
  let fixture: ComponentFixture<ToolTabsComponent>;
  const host = (): HTMLElement => fixture.nativeElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToolTabsComponent],
      providers: [
        provideRouter([{ path: 'x/:tool', component: BlankComponent }]),
        provideTaiga(),
        provideTranslateService(),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ToolTabsComponent);
    fixture.componentRef.setInput('groups', GROUPS);
    fixture.componentRef.setInput('labelKey', 'N.LABEL');
    fixture.detectChanges();
  });

  it('draws one labelled group per entry with a link for each tab', () => {
    expect(host().querySelectorAll('.group').length).toBe(2);
    expect(host().querySelectorAll('a.tab').length).toBe(3);
    expect(host().querySelector('nav')!.getAttribute('aria-label')).toBe('N.LABEL');
    expect(host().querySelector('.tabs')!.getAttribute('aria-label')).toBe('G.ONE');
    expect(host().querySelector('a.tab')!.getAttribute('href')).toBe('/x/a');
  });

  it('marks the tab for the current URL, and only that one', async () => {
    await TestBed.inject(Router).navigateByUrl('/x/b');
    fixture.detectChanges();
    const active = host().querySelectorAll('a.tab.is-active');
    expect(active.length).toBe(1);
    expect(active[0].textContent).toContain('T.B');
    expect(active[0].getAttribute('aria-current')).toBe('page');
  });

  it('hides the decorative icon and caption from assistive technology', () => {
    expect(host().querySelector('.icon')!.getAttribute('aria-hidden')).toBe('true');
    expect(host().querySelector('.caption')!.getAttribute('aria-hidden')).toBe('true');
  });
});
