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
    expect(host().querySelector('button.format[aria-pressed="true"]')?.textContent?.trim()).toBe('Flutter Dart');
  });

  it('copies the export text', () => {
    fixture.componentInstance.selectFormat('css');
    fixture.componentInstance.copy();
    expect(copyMessage).toHaveBeenCalledWith(fixture.componentInstance.exportText());
    expect(fixture.componentInstance.exportText()).toContain(':root {');
  });
});
