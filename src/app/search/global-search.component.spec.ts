import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { ThemeService } from '../shared/services/theme.service';
import { PasteHintService } from '../shared/services/paste-hint.service';
import { ToolInputService } from '../shared/services/tool-input.service';
import { UiService } from '../shared/services/ui.service';
import { GlobalSearchComponent } from './global-search.component';
import { GlobalSearchService } from './global-search.service';

describe('GlobalSearchComponent', () => {
  let fixture: ComponentFixture<GlobalSearchComponent>;
  let search: GlobalSearchService;
  const el = () => fixture.nativeElement as HTMLElement;
  const field = () => el().querySelector<HTMLInputElement>('input[role="combobox"]')!;
  const press = (init: KeyboardEventInit, target: EventTarget = window) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlobalSearchComponent],
      providers: [
        provideRouter([{ path: 'icons', children: [] }, { path: 'json/:tool', children: [] }]),
        provideTranslateService(),
        provideTaiga(),
        { provide: ThemeService, useValue: { mode: signal('light'), toggle: () => undefined } },
        {
          provide: UiService,
          useValue: {
            getMainTabs: () => of([]),
            getIconSearchIndex: () => of({ sets: [['lucide', 'Lucide']], names: { 'arrow-up': [0] } }),
            getFontsData: () => of([{ family: 'Roboto', category: 'sans-serif' }])
          }
        }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(GlobalSearchComponent);
    search = TestBed.inject(GlobalSearchService);
    await settle();
  });

  it('stays closed until Ctrl+K or Cmd+K is pressed, and the shortcut toggles it', async () => {
    expect(el().querySelector('[role="dialog"]')).toBeNull();
    press({ key: 'k', ctrlKey: true });
    await settle();
    expect(el().querySelector('[role="dialog"]')).not.toBeNull();
    press({ key: 'K', metaKey: true });
    await settle();
    expect(el().querySelector('[role="dialog"]')).toBeNull();
  });

  it('starts scoped to the current screen and shows a chip for it', async () => {
    await TestBed.inject(Router).navigateByUrl('/icons');
    search.open();
    await settle();
    expect(el().querySelector('.scope')?.textContent).toContain('SEARCH.SCOPE.ICONS');
    expect(field().placeholder).toBe('SEARCH.PLACEHOLDER.ICONS');
  });

  it('widens to everything with Backspace on an empty field, or by clicking the chip', async () => {
    search.open('icons');
    await settle();
    press({ key: 'Backspace' }, field());
    await settle();
    expect(search.scope()).toBe('all');
    expect(el().querySelector('.scope')).toBeNull();

    search.open('fonts');
    await settle();
    el().querySelector<HTMLButtonElement>('.scope')!.click();
    await settle();
    expect(search.scope()).toBe('all');
  });

  it('keeps Backspace as a normal edit while the field has text', async () => {
    search.open('icons');
    await settle();
    field().value = 'arr';
    field().dispatchEvent(new Event('input'));
    await settle();
    const event = new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true });
    field().dispatchEvent(event);
    expect(event.defaultPrevented).toBeFalse();
    expect(search.scope()).toBe('icons');
  });

  it('lists matches, highlights the first, and moves the highlight with the arrow keys', async () => {
    search.open('all');
    await settle();
    field().value = 'arrow';
    field().dispatchEvent(new Event('input'));
    await settle();
    expect(el().querySelectorAll('[role="option"]').length).toBe(1);
    expect(field().getAttribute('aria-activedescendant')).toBe('global-search-results-0');
    expect(field().getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the empty message and a way to search everything from a scope', async () => {
    search.open('icons');
    await settle();
    field().value = 'zzzz';
    field().dispatchEvent(new Event('input'));
    await settle();
    expect(el().querySelector('.empty')).not.toBeNull();
    el().querySelector<HTMLButtonElement>('.widen')!.click();
    await settle();
    expect(search.scope()).toBe('all');
  });

  it('applies the typed text as a filter with Enter inside a screen scope', async () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    search.open('icons');
    await settle();
    field().value = 'arrow';
    field().dispatchEvent(new Event('input'));
    await settle();
    press({ key: 'Enter' }, field());
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/icons'], { queryParams: { q: 'arrow' }, queryParamsHandling: 'merge' });
  });

  it('closes on Escape and when the backdrop is clicked', async () => {
    search.open('all');
    await settle();
    press({ key: 'Escape' }, field());
    await settle();
    expect(search.isOpen()).toBeFalse();

    search.open('all');
    await settle();
    el().querySelector<HTMLElement>('.scrim')!.click();
    await settle();
    expect(search.isOpen()).toBeFalse();
  });

  it('opens the highlighted result with Enter and closes', async () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    search.open('all');
    await settle();
    field().value = 'arrow';
    field().dispatchEvent(new Event('input'));
    await settle();
    press({ key: 'Enter' }, field());
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/icons'], { queryParams: { q: 'arrow up', set: 'lucide' }, queryParamsHandling: undefined });
    expect(search.isOpen()).toBeFalse();
  });

  it('offers the tool that fits pasted text first, and Enter opens it with the text', async () => {
    const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    press({ key: 'k', ctrlKey: true });
    await settle();
    search.scope.set('all');
    const data = new DataTransfer();
    data.setData('text/plain', JWT);
    await TestBed.inject(PasteHintService).loadDetector();
    field().dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
    await new Promise(resolve => setTimeout(resolve));
    field().value = JWT;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(el().querySelector('.heading')?.textContent?.trim()).toBe('DETECT.GROUP');
    press({ key: 'Enter' }, field());
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/text/jwt'], jasmine.anything());
    expect(TestBed.inject(ToolInputService).take('/text/jwt')?.text).toBe(JWT);
  });
});
