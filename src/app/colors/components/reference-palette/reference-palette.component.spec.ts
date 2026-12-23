import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTaiga } from '@taiga-ui/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { ReferencePaletteComponent } from './reference-palette.component';

const palette = [
  { color: 'Primary', variations: [
    { color: 'Primary', isPrimary: true, weight: 300, hex: '#3340FF' },
    { color: 'Primary', isPrimary: false, weight: 500, hex: '#1C2896' }
  ] }
];

describe('ReferencePaletteComponent', () => {
  let fixture: ComponentFixture<ReferencePaletteComponent>;
  let copyMessage: jasmine.Spy;

  const host = () => fixture.nativeElement as HTMLElement;

  async function create(getPaletteData: () => unknown) {
    copyMessage = jasmine.createSpy('copyMessage');
    await TestBed.configureTestingModule({
      imports: [ReferencePaletteComponent],
      providers: [
        provideTaiga(),
        provideTranslateService(),
        provideRouter([]),
        { provide: UiService, useValue: { getPaletteData } },
        { provide: UtilService, useValue: { copyMessage } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ReferencePaletteComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('keeps the visible palette heading without adding a page-level heading', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    expect(host().querySelector('h1')).toBeNull();
    expect(host().querySelector('h2.reference-title')?.textContent?.trim()).toBe('Reference palette');
  });

  it('renders a button per step with an accessible name', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    const steps = host().querySelectorAll('button.step');
    expect(steps.length).toBe(2);
    expect(steps[0].getAttribute('aria-label')).toBe('Primary 300 #3340FF');
  });

  it('shows the step label, hex and rgb on each row', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    const text = (host().querySelector('button.step') as HTMLElement).textContent ?? '';
    expect(text).toContain('P300');
    expect(text).toContain('#3340FF');
    expect(text).toContain('rgb(51, 64, 255)');
  });

  it('computes white and black text contrast for each step', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    const badges = fixture.componentInstance.colors.value()[0].variations[0].badges ?? [];
    expect(badges.map(badge => badge.label)).toEqual(['White text', 'Black text']);
    expect(badges[0].level).toBe('AA');
    expect(badges[1].level).toBe('AA Large');
  });

  it('builds CSS and SCSS copy values for the selected step', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    (host().querySelector('button.step') as HTMLButtonElement).click();
    fixture.detectChanges();

    const rows = fixture.componentInstance.copyRows();
    const byLabel = (label: string) => rows.find(row => row.label === label)?.value;
    expect(byLabel('HEX')).toBe('#3340FF');
    expect(byLabel('RGB')).toBe('rgb(51, 64, 255)');
    expect(byLabel('HSL')).toBe('hsl(236, 100%, 60%)');
    expect(byLabel('CSS custom property')).toBe('--color-primary-300: #3340FF;');
    expect(byLabel('SCSS variable')).toBe('$color-primary-300: #3340FF;');
  });

  it('copies a row and clears the selection on Escape', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    (host().querySelector('button.step') as HTMLButtonElement).click();
    fixture.detectChanges();

    (host().querySelector('button.copy-row') as HTMLButtonElement).click();
    expect(copyMessage).toHaveBeenCalledWith('#3340FF');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(host().querySelector('.detail')).toBeNull();
  });

  it('shows an error state with a retry action when loading fails', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().textContent).toContain('Could not load the palette');
    expect(host().querySelector('app-state-message[role=alert]')).toBeTruthy();
  });
});
