import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ProjectService } from '../../../shared/services/project.service';
import { UtilService } from '../../../shared/services/util.service';
import { decodeScheme, encodeScheme, generateScheme } from '../../utils/palette-generator';
import { PaletteComponent } from './palette.component';

describe('PaletteComponent', () => {
  let fixture: ComponentFixture<PaletteComponent>;
  let copyMessage: jasmine.Spy;
  const host = () => fixture.nativeElement as HTMLElement;
  const scheme = generateScheme(() => 0.3);

  async function create(p: string | null, mode: string | null = null, view: string | null = null) {
    copyMessage = jasmine.createSpy('copyMessage');
    await TestBed.configureTestingModule({
      imports: [PaletteComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ ...(p ? { p } : {}), ...(mode ? { mode } : {}), ...(view ? { view } : {}) })) } },
        { provide: UtilService, useValue: { copyMessage } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(PaletteComponent);
    fixture.detectChanges();
  }

  it('shows an empty state with a link to the generator when the URL has no palette', async () => {
    await create(null);
    expect(host().textContent).toContain('No palette to preview');
    expect(host().querySelector('app-template-gallery')).toBeNull();
    expect(host().querySelector('a[href="/colors/generator"]')).toBeTruthy();
  });

  it('offers the project palette on the empty screen when the project has one', async () => {
    await create(null);
    const palette = encodeScheme(scheme);
    TestBed.inject(ProjectService).setPalette(palette);
    fixture.detectChanges();
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent?.includes('project palette'))!.click();
    expect((navigate.calls.mostRecent().args[1] as { queryParams: { p: string } }).queryParams.p).toBe(palette);
    TestBed.inject(ProjectService).clear();
  });

  it('fills the empty state with a random sample palette', async () => {
    await create(null);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent?.includes('sample palette'))!.click();
    const extras = navigate.calls.mostRecent().args[1] as { queryParams: { p: string } };
    expect(decodeScheme(extras.queryParams.p)?.families.length).toBe(8);
  });

  it('shows the sample screens for the palette in the URL', async () => {
    await create(encodeScheme(scheme));
    expect(host().querySelector('app-template-gallery')).toBeTruthy();
  });

  it('ignores a malformed palette in the URL', async () => {
    await create('not-a-palette');
    expect(host().querySelector('app-template-gallery')).toBeNull();
  });

  it('shows one family card per family plus a roles card', async () => {
    await create(encodeScheme(scheme));
    expect(host().querySelectorAll('button.family-card').length).toBe(scheme.families.length + 1);
  });

  it('shows the 50 to 900 shades when a family is tapped', async () => {
    await create(encodeScheme(scheme));
    (host().querySelector('button.family-card') as HTMLButtonElement).click();
    fixture.detectChanges();
    const labels = Array.from(host().querySelectorAll('button.shade-card .card-label')).map(el => el.textContent?.trim());
    expect(labels).toEqual(['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']);
  });

  it('copies the selected shade and applies it as the family primary in the preview', async () => {
    await create(encodeScheme(scheme));
    (host().querySelector('button.family-card') as HTMLButtonElement).click();
    fixture.detectChanges();
    const shade300 = host().querySelectorAll('button.shade-card')[3] as HTMLButtonElement;
    shade300.click();
    fixture.detectChanges();

    const hex = scheme.families[0].shades[3].hex;
    expect(host().querySelector('.selected-bar')?.textContent).toContain(hex);
    (host().querySelector('.selected-bar button') as HTMLButtonElement).click();
    expect(copyMessage).toHaveBeenCalledWith(hex);

    const applied = fixture.componentInstance.previewScheme();
    expect(applied?.families[0].shades.find(shade => shade.step === 500)?.hex).toBe(hex);
  });

  it('shows dark sample screens when the URL asks for dark mode', async () => {
    await create(encodeScheme(scheme), 'dark');
    const neutral900 = scheme.families[7].shades.find(shade => shade.step === 900)?.hex;
    const style = host().querySelector('.gallery')?.getAttribute('style') ?? '';
    expect(style).toContain(`--c-background: ${neutral900}`);
    expect(fixture.componentInstance.darkPreview()).toBeTrue();
    const appearance = host().querySelector('tui-segmented[aria-label="Screen appearance"]');
    expect(Array.from(appearance!.querySelectorAll('button')).map(button => button.textContent?.trim())).toEqual(['Light', 'Dark']);
  });

  it('switches between light and dark screens from the toolbar', async () => {
    await create(encodeScheme(scheme));
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Screen appearance"] button')[1].click();
    expect((navigate.calls.mostRecent().args[1] as { queryParams: { mode: string } }).queryParams.mode).toBe('dark');
  });

  it('shows only the chosen group of screens', async () => {
    await create(encodeScheme(scheme));
    expect(Array.from(host().querySelectorAll('.group-title')).map(el => el.textContent?.trim()))
      .toEqual(['Mobile screens', 'Desktop screens', 'Components']);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Screens to show"] button')[2].click();
    expect((navigate.calls.mostRecent().args[1] as { queryParams: { view: string } }).queryParams.view).toBe('desktop');
  });

  it('reads the screen group from the URL', async () => {
    await create(encodeScheme(scheme), null, 'mobile');
    expect(Array.from(host().querySelectorAll('.group-title')).map(el => el.textContent?.trim())).toEqual(['Mobile screens']);
    expect(fixture.componentInstance.viewIndex()).toBe(1);
  });

  it('copies the page link and says so', async () => {
    await create(encodeScheme(scheme));
    const write = spyOn(navigator.clipboard, 'writeText').and.resolveTo();
    await fixture.componentInstance.copyLink();
    fixture.detectChanges();
    expect(write).toHaveBeenCalledWith(window.location.href);
    expect(host().querySelector('.link-status')?.textContent).toContain('Link copied');
  });

  it('clears the selected color so the sample screens go back to the original palette', async () => {
    await create(encodeScheme(scheme));
    (host().querySelector('button.family-card') as HTMLButtonElement).click();
    fixture.detectChanges();
    (host().querySelectorAll('button.shade-card')[3] as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(host().querySelector('.selected-bar')).toBeTruthy();
    Array.from(host().querySelectorAll<HTMLButtonElement>('.selected-bar button')).find(b => b.textContent?.includes('Clear'))!.click();
    fixture.detectChanges();
    expect(host().querySelector('.selected-bar')).toBeNull();
    expect(fixture.componentInstance.previewScheme()).toBe(fixture.componentInstance.scheme());
  });

  it('uses light sample screens by default', async () => {
    await create(encodeScheme(scheme));
    const neutral50 = scheme.families[7].shades.find(shade => shade.step === 50)?.hex;
    const style = host().querySelector('.gallery')?.getAttribute('style') ?? '';
    expect(style).toContain(`--c-background: ${neutral50}`);
  });
});
