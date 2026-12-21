import { provideTaiga } from '@taiga-ui/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { decodeScheme } from '../../utils/palette-generator';
import { UtilService } from '../../../shared/services/util.service';
import { GeneratorComponent } from './generator.component';

describe('GeneratorComponent', () => {
  let fixture: ComponentFixture<GeneratorComponent>;
  let copyMessage: jasmine.Spy;

  const host = () => fixture.nativeElement as HTMLElement;

  beforeEach(async () => {
    copyMessage = jasmine.createSpy('copyMessage');
    await TestBed.configureTestingModule({
      imports: [GeneratorComponent],
      providers: [
        provideTaiga(),
        provideRouter([]),
        provideTranslateService(),
        { provide: UtilService, useValue: { copyMessage } },
        { provide: UiService, useValue: { getPaletteData: () => of([]) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(GeneratorComponent);
    fixture.detectChanges();
  });

  it('renders eight semantic and brand families plus a roles card', () => {
    const cards = host().querySelectorAll('section.family-card');
    expect(cards.length).toBe(9);
    expect(cards[0].querySelector('.family-title')?.textContent?.trim()).toBe('Primary');
    expect(cards[8].querySelector('.family-title')?.textContent?.trim()).toBe('Roles');
  });

  it('shows contrast badges on every swatch', () => {
    const rows = fixture.componentInstance.families().reduce((sum, family) => sum + family.rows.length, 0);
    expect(host().querySelectorAll('li.step').length).toBe(rows);
    expect(host().querySelectorAll('.swatch .badge').length).toBe(rows * 2);
  });

  it('has a download button for each export format', () => {
    const buttons = host().querySelectorAll('.export-actions button[aria-label^="Download"]');
    expect(buttons.length).toBe(4);
    expect(buttons[0].getAttribute('aria-label')).toBe('Download Android XML');
  });

  it('opens the palette screen with the scheme in the URL', () => {
    const router = TestBed.inject(Router);
    const navigate = spyOn(router, 'navigate').and.resolveTo(true);
    fixture.componentInstance.useInPalette();
    const [commands, extras] = navigate.calls.mostRecent().args as [string[], { queryParams: { p: string } }];
    expect(commands).toEqual(['/palette']);
    expect(decodeScheme(extras.queryParams.p)).toEqual(fixture.componentInstance.scheme());
  });

  it('picks a primary color for the generated scheme', () => {
    fixture.componentInstance.pickPrimary('#3340FF');
    expect(fixture.componentInstance.scheme().families[0].name).toBe('Primary');
  });

  it('shows the primary color in the brand field and rebuilds the scheme around a typed color', async () => {
    const field = () => host().querySelector<HTMLInputElement>('#generator-brand')!;
    await fixture.whenStable();
    expect(field().value).toMatch(/^#[0-9A-F]{6}$/i);
    fixture.componentInstance.applyBrand('#e91e63');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.brandText().toUpperCase()).toBe('#E91E63');
    expect(field().value.toUpperCase()).toBe('#E91E63');
    const hue = fixture.componentInstance.scheme().families[0].shades.find(shade => shade.step === 500)!.hex;
    expect(hue).not.toBe('#3340FF');
    expect(fixture.componentInstance.brandInvalid()).toBeFalse();
  });

  it('builds the scheme as soon as a complete hex is typed or picked, but not a partial one', () => {
    const before = fixture.componentInstance.scheme();
    fixture.componentInstance.onBrandInput('#e91e');
    expect(fixture.componentInstance.scheme()).toBe(before);
    fixture.componentInstance.onBrandInput('#e91e63');
    expect(fixture.componentInstance.scheme()).not.toBe(before);
  });

  it('converts a pasted rgb() color into the brand color', () => {
    const data = new DataTransfer();
    data.setData('text', 'rgb(233, 30, 99)');
    const event = new ClipboardEvent('paste', { clipboardData: data, cancelable: true });
    fixture.componentInstance.onBrandPaste(event);
    expect(event.defaultPrevented).toBeTrue();
    expect(fixture.componentInstance.brandText().toUpperCase()).toBe('#E91E63');
  });

  it('marks an unreadable brand color invalid and leaves the scheme alone', () => {
    const before = fixture.componentInstance.scheme();
    fixture.componentInstance.applyBrand('not a color');
    expect(fixture.componentInstance.brandInvalid()).toBeTrue();
    expect(fixture.componentInstance.scheme()).toBe(before);
  });

  it('does not reshuffle the other families when the same brand color is applied again', () => {
    fixture.componentInstance.applyBrand('#e91e63');
    const first = fixture.componentInstance.scheme();
    fixture.componentInstance.applyBrand('#e91e63');
    expect(fixture.componentInstance.scheme()).toBe(first);
  });

  it('regenerates the palette on shuffle', () => {
    const before = fixture.componentInstance.scheme();
    fixture.componentInstance.shuffle();
    fixture.detectChanges();
    expect(fixture.componentInstance.scheme()).not.toBe(before);
  });

  it('previews the selected export format', () => {
    fixture.componentInstance.selectFormat('flutter');
    fixture.detectChanges();
    expect(host().querySelector('pre.code code')?.textContent).toContain('MaterialColor');
    const tabs = Array.from(host().querySelectorAll<HTMLButtonElement>('tui-segmented.format-tabs button'));
    expect(tabs[fixture.componentInstance.formatIndex()].textContent?.trim()).toBe('Flutter Dart');
  });

  it('switches the preview when a format tab is clicked', () => {
    const tabs = Array.from(host().querySelectorAll<HTMLButtonElement>('tui-segmented.format-tabs button'));
    const index = fixture.componentInstance.formats.findIndex(option => option.key === 'css');
    tabs[index].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.format()).toBe('css');
    expect(host().querySelector('pre.code code')?.textContent).toContain(':root {');
  });

  it('copies the export text', () => {
    fixture.componentInstance.selectFormat('css');
    fixture.componentInstance.copy();
    expect(copyMessage).toHaveBeenCalledWith(fixture.componentInstance.exportText());
    expect(fixture.componentInstance.exportText()).toContain(':root {');
  });

  describe('colors from an image', () => {
    async function choose(file: File): Promise<void> {
      const input = document.createElement('input');
      input.type = 'file';
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      await fixture.componentInstance.onImage({ target: input } as unknown as Event);
      fixture.detectChanges();
    }
    async function png(color: string): Promise<File> {
      const canvas = document.createElement('canvas');
      canvas.width = 8;
      canvas.height = 8;
      const context = canvas.getContext('2d')!;
      context.fillStyle = color;
      context.fillRect(0, 0, 8, 8);
      const blob = await new Promise<Blob>(resolve => canvas.toBlob(result => resolve(result!), 'image/png'));
      return new File([blob], 'brand.png', { type: 'image/png' });
    }

    it('offers the image colors and builds the scheme around the first one', async () => {
      await choose(await png('#e62814'));
      const swatches = host().querySelectorAll<HTMLButtonElement>('.image-swatch');
      expect(swatches.length).toBe(1);
      expect(swatches[0].getAttribute('aria-label')).toBe('Use #E62814 as the brand color');
      expect(swatches[0].getAttribute('aria-pressed')).toBe('true');
      expect(fixture.componentInstance.brandText()).toBe('#E62814');
      expect(host().querySelector('.image-error')).toBeNull();
    });

    it('shows an error and no swatches for a file that is not an image', async () => {
      await choose(new File(['not an image'], 'notes.png', { type: 'image/png' }));
      expect(host().querySelector('.image-swatch')).toBeNull();
      expect(host().querySelector('.image-error')?.getAttribute('role')).toBe('alert');
    });
  });
});
