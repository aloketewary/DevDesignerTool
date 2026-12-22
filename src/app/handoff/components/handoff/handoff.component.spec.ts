import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { encodeScheme, generateScheme } from '../../../colors/utils/palette-generator';
import { FontLoaderService } from '../../../fonts/font/font-loader.service';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { HandoffComponent } from './handoff.component';

const fonts = [
  { family: 'Roboto', category: 'sans-serif', variants: ['regular', '700'], files: {} },
  { family: 'Lora', category: 'serif', variants: ['regular'], files: {} },
];
const palette = encodeScheme(generateScheme(() => 0.5, '#3340FF'));

describe('HandoffComponent', () => {
  let fixture: ComponentFixture<HandoffComponent>;
  let copyMessage: jasmine.Spy;
  const host = (): HTMLElement => fixture.nativeElement;

  async function create(query: Record<string, string>): Promise<void> {
    copyMessage = jasmine.createSpy('copyMessage');
    await TestBed.configureTestingModule({
      imports: [HandoffComponent],
      providers: [
        provideRouter([]),
        provideTaiga(),
        provideTranslateService(),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(query)) } },
        { provide: UiService, useValue: { getFontsData: () => of(fonts) } },
        { provide: FontLoaderService, useValue: { load: () => Promise.resolve() } },
        { provide: UtilService, useValue: { copyMessage, showMessage: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(HandoffComponent);
    fixture.detectChanges();
  }

  it('lists eight color families with ten shades each', async () => {
    await create({ p: palette, font: 'Roboto' });
    expect(host().querySelectorAll('.family').length).toBe(8);
    expect(host().querySelectorAll('.shade').length).toBe(80);
  });

  it('lists the ten fixed roles and one text role per family', async () => {
    await create({ p: palette, font: 'Roboto' });
    expect(host().querySelectorAll('table.role-table tbody tr').length).toBe(18);
    expect(host().querySelector('table.role-table code')?.textContent).toContain('background');
  });

  it('shows one contrast row per checked pair', async () => {
    await create({ p: palette, font: 'Roboto' });
    expect(host().querySelector('#handoff-contrast')?.closest('section')?.querySelectorAll('tbody tr').length).toBe(14);
  });

  it('copies a shade hex when its chip is pressed', async () => {
    await create({ p: palette, font: 'Roboto' });
    host().querySelector<HTMLButtonElement>('.chip')?.click();
    expect(copyMessage).toHaveBeenCalledWith(jasmine.stringMatching(/^#[0-9A-F]{6}$/));
  });

  it('shows an empty state when the link has no valid palette', async () => {
    await create({ p: 'not-a-palette' });
    expect(host().querySelector('app-state-message')).not.toBeNull();
    expect(host().querySelectorAll('.family').length).toBe(0);
  });
  it('shows the heading font and copies its stack when the link names one', async () => {
    await create({ p: palette, font: 'Roboto', heading: 'Lora' });
    expect(host().querySelector('.heading-label')).not.toBeNull();
    expect(host().textContent).toContain('font-family: "Lora", sans-serif;');
    const buttons = Array.from(host().querySelectorAll<HTMLButtonElement>('.stack button'));
    buttons[1].click();
    expect(copyMessage).toHaveBeenCalledWith('font-family: "Lora", sans-serif;');
  });
  it('shows no heading font block without a heading or when it matches the body font', async () => {
    await create({ p: palette, font: 'Roboto', heading: 'Roboto' });
    expect(host().querySelector('.heading-label')).toBeNull();
  });
});
