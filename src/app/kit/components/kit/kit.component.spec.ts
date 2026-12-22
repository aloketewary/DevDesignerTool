import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of } from 'rxjs';
import { decodeScheme, encodeScheme, generateScheme } from '../../../colors/utils/palette-generator';
import { FontLoaderService } from '../../../fonts/font/font-loader.service';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { KitComponent } from './kit.component';

const fonts = [
  { family: 'Roboto', category: 'sans-serif', variants: ['regular', '700'], files: {} },
  { family: 'Lora', category: 'serif', variants: ['regular'], files: {} },
  { family: 'Montserrat', category: 'sans-serif', variants: ['regular', '700'], files: {} },
  { family: 'Roboto Slab', category: 'serif', variants: ['regular', '700'], files: {} },
];

describe('KitComponent', () => {
  let fixture: ComponentFixture<KitComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const hexInput = (): HTMLInputElement => host().querySelector<HTMLInputElement>('#kit-hex')!;
  const cssPreview = (): string => host().querySelector('pre.code')?.textContent ?? '';
  const applyButton = (): HTMLButtonElement => host().querySelector<HTMLButtonElement>('.row > button')!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KitComponent],
      providers: [
        provideTaiga(),
        provideRouter([]),
        provideTranslateService(),
        { provide: UiService, useValue: { getFontsData: () => of(fonts) } },
        { provide: FontLoaderService, useValue: { load: () => Promise.resolve() } },
        { provide: UtilService, useValue: { copyMessage: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(KitComponent);
    fixture.detectChanges();
  });

  it('shows one swatch per color family and lists the kit files', () => {
    expect(host().querySelectorAll('.swatch').length).toBe(8);
    const paths = Array.from(host().querySelectorAll('.files code'), code => code.textContent?.trim());
    expect(paths).toEqual([
      'README.md',
      'tokens/colors.css',
      'tokens/colors.tokens.json',
      'tailwind.config.js',
      'styles/typography.css',
    ]);
  });

  it('fills the color field with the current primary color', () => {
    const primary = host().querySelector<HTMLElement>('.swatch')!.style.background;
    expect(hexInput().value).toMatch(/^#[0-9A-F]{6}$/);
    expect(primary).not.toBe('');
    hexInput().value = '#e91e63';
    applyButton().click();
    fixture.detectChanges();
    expect(hexInput().value).toBe('#E91E63');
  });

  it('rejects an invalid hex value and keeps the current colors', () => {
    const before = cssPreview();
    hexInput().value = 'not-a-color';
    applyButton().click();
    fixture.detectChanges();

    expect(host().querySelector('[role="alert"]')).not.toBeNull();
    expect(hexInput().getAttribute('aria-invalid')).toBe('true');
    expect(cssPreview()).toBe(before);
  });

  it('regenerates the colors from a valid hex value', () => {
    const before = cssPreview();
    hexInput().value = '#e91e63';
    applyButton().click();
    fixture.detectChanges();

    expect(hexInput().getAttribute('aria-invalid')).toBe('false');
    expect(cssPreview()).not.toBe(before);
    expect(cssPreview()).toContain('--color-primary-500:');
  });

  it('offers the font list in the select', () => {
    const options = Array.from(host().querySelectorAll<HTMLOptionElement>('#kit-font option'), option => option.value);
    expect(options).toEqual(['Lora', 'Montserrat', 'Roboto', 'Roboto Slab']);
  });
});

describe('KitComponent heading font', () => {
  let fixture: ComponentFixture<KitComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const instance = () => fixture.componentInstance as unknown as { onHeading: (name: string | null) => void };
  const pairButtons = () => Array.from(host().querySelectorAll<HTMLButtonElement>('.pair'));
  beforeEach(async () => {
    localStorage.removeItem('project');
    await TestBed.configureTestingModule({
      imports: [KitComponent],
      providers: [
        provideTaiga(),
        provideRouter([]),
        provideTranslateService(),
        { provide: UiService, useValue: { getFontsData: () => of(fonts) } },
        { provide: FontLoaderService, useValue: { load: () => Promise.resolve() } },
        { provide: UtilService, useValue: { copyMessage: () => undefined } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(KitComponent);
    fixture.detectChanges();
  });
  afterEach(() => localStorage.removeItem('project'));
  it('suggests heading fonts for the body font from the catalog', () => {
    const names = pairButtons().map(button => button.querySelector('.pair-name')?.textContent?.trim());
    expect(names).toContain('Montserrat');
    expect(names).not.toContain('Roboto');
  });
  it('picks a suggestion, shows it as pressed and saves it to the project', () => {
    pairButtons().find(button => button.textContent?.includes('Montserrat'))!.click();
    fixture.detectChanges();
    const pressed = pairButtons().filter(button => button.getAttribute('aria-pressed') === 'true');
    expect(pressed.length).toBe(1);
    expect(host().querySelector('.specimen-heading')).not.toBeNull();
    const saved = JSON.parse(localStorage.getItem('project')!);
    expect(saved.headingFont).toBe('Montserrat');
    expect(saved.font).toBe('Roboto');
  });
  it('clears the heading font when the pressed suggestion is chosen again', () => {
    const montserrat = () => pairButtons().find(button => button.textContent?.includes('Montserrat'))!;
    montserrat().click();
    fixture.detectChanges();
    montserrat().click();
    fixture.detectChanges();
    expect(host().querySelector('.specimen-heading')).toBeNull();
    expect(JSON.parse(localStorage.getItem('project')!).headingFont).toBeNull();
  });
  it('ships the heading font in the kit files', () => {
    instance().onHeading('Montserrat');
    fixture.detectChanges();
    const files = (fixture.componentInstance as unknown as { files: () => Array<{ path: string; text: string }> }).files();
    const typography = files.find(file => file.path === 'styles/typography.css')!.text;
    expect(typography).toContain("--font-family-heading: 'Montserrat', sans-serif;");
    expect(files.find(file => file.path === 'tailwind.config.js')!.text).toContain('"heading"');
  });
});

describe('KitComponent and the saved project', () => {
  async function create(saved?: { palette: string | null; font: string | null; headingFont?: string | null; icons?: unknown[] }) {
    localStorage.removeItem('project');
    if (saved) {
      localStorage.setItem('project', JSON.stringify(saved));
    }
    await TestBed.configureTestingModule({
      imports: [KitComponent],
      providers: [
        provideTaiga(),
        provideRouter([]),
        provideTranslateService(),
        { provide: UiService, useValue: { getFontsData: () => of(fonts) } },
        { provide: FontLoaderService, useValue: { load: () => Promise.resolve() } },
        { provide: UtilService, useValue: { copyMessage: () => undefined } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(KitComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => localStorage.removeItem('project'));

  it('starts from the project font and palette', async () => {
    const palette = encodeScheme(generateScheme(() => 0.4));
    const fixture = await create({ palette, font: 'Lora' });
    expect((fixture.componentInstance as unknown as { family: () => string }).family()).toBe('Lora');
    const primary = generateScheme(() => 0.4).families[0].shades.find(shade => shade.step === 500)!.hex;
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#kit-hex')!.value.toUpperCase()).toBe(primary.toUpperCase());
  });

  it('saves a shuffled palette and the font to the project', async () => {
    const fixture = await create();
    const instance = fixture.componentInstance as unknown as { shuffle: () => void; onFamily: (name: string) => void };
    instance.shuffle();
    instance.onFamily('Lora');
    const saved = JSON.parse(localStorage.getItem('project')!);
    expect(decodeScheme(saved.palette)).not.toBeNull();
    expect(saved.font).toBe('Lora');
  });

  it('does not touch the project just by opening the kit', async () => {
    await create();
    expect(localStorage.getItem('project')).toBeNull();
  });
  it('lists the project icons, ships them in the files and removes one on request', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
    const fixture = await create({
      palette: null, font: null,
      icons: [{ id: 'lucide:star', name: 'star', libraryName: 'Lucide', svg, exportable: true }]
    });
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('.kit-icon').length).toBe(1);
    expect(Array.from(host.querySelectorAll('.files code'), code => code.textContent?.trim())).toContain('icons/lucide-star.svg');
    host.querySelector<HTMLButtonElement>('.kit-icon button')!.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('.kit-icon').length).toBe(0);
    expect(Array.from(host.querySelectorAll('.files code'), code => code.textContent?.trim()).some(path => path?.startsWith('icons/'))).toBeFalse();
  });
});
