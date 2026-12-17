import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { ColorsComponent } from './colors.component';

const palette = [
  { color: 'Deep Purple', variations: [
    { color: '#000000', isPrimary: true, weight: 300, hex: '#9575CD' },
    { color: '#FFFFFF', isPrimary: true, weight: 900, hex: '#311B92' }
  ] }
];

describe('ColorsComponent', () => {
  let fixture: ComponentFixture<ColorsComponent>;
  let copyMessage: jasmine.Spy;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(getColorsData: () => unknown) {
    copyMessage = jasmine.createSpy('copyMessage');
    await TestBed.configureTestingModule({
      imports: [ColorsComponent, MatIconTestingModule],
      providers: [
        provideTranslateService(),
        { provide: UiService, useValue: { getColorsData } },
        { provide: UtilService, useValue: { copyMessage } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ColorsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders a button per shade with an accessible name', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    const buttons = host().querySelectorAll('button.card');
    expect(buttons.length).toBe(2);
    expect(buttons[0].getAttribute('aria-label')).toBe('Deep Purple 300 #9575CD');
  });

  it('builds copy values for the selected shade', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    (host().querySelector('button.card') as HTMLButtonElement).click();
    fixture.detectChanges();
    const rows = fixture.componentInstance.copyRows();
    const byLabel = (label: string) => rows.find(row => row.label === label)?.value;
    expect(byLabel('HEX')).toBe('#9575CD');
    expect(byLabel('RGB')).toBe('rgb(149, 117, 205)');
    expect(byLabel('Android XML')).toBe('<color name="deep_purple_300">#9575CD</color>');
    expect(byLabel('Materialize css (background color)')).toBe('deep-purple lighten-2');
    expect(byLabel('Materialize css (text color)')).toBe('deep-purple-text text-lighten-2');
  });

  it('copies a row and clears the selection on Escape', async () => {
    await create(() => of(JSON.parse(JSON.stringify(palette))));
    (host().querySelector('button.card') as HTMLButtonElement).click();
    fixture.detectChanges();
    (host().querySelector('button.copy-row') as HTMLButtonElement).click();
    expect(copyMessage).toHaveBeenCalledWith('#9575CD');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(host().querySelector('.detail')).toBeNull();
  });

  it('shows an error state with a retry action when loading fails', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().textContent).toContain('Could not load colors');
    expect(host().querySelector('app-state-message[role=alert]')).toBeTruthy();
  });
});
