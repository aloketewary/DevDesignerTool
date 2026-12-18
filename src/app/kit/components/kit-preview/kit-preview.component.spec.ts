import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { generateScheme } from '../../../colors/utils/palette-generator';
import { KitPreviewComponent } from './kit-preview.component';

describe('KitPreviewComponent', () => {
  let fixture: ComponentFixture<KitPreviewComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const surface = (): HTMLElement => host().querySelector<HTMLElement>('.surface')!;
  const modeButton = (index: number): HTMLButtonElement => host().querySelectorAll<HTMLButtonElement>('.modes button')[index];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KitPreviewComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(KitPreviewComponent);
    fixture.componentRef.setInput('scheme', generateScheme(() => 0.5, '#3340FF'));
    fixture.componentRef.setInput('fontFamily', 'Roboto');
    fixture.detectChanges();
  });

  it('starts in light mode and draws one label per color family', () => {
    expect(surface().getAttribute('data-mode')).toBe('light');
    expect(host().querySelectorAll('.label').length).toBe(8);
  });

  it('switches to dark values when the dark button is pressed', () => {
    const lightBackground = surface().style.getPropertyValue('--c-background');
    modeButton(1).click();
    fixture.detectChanges();

    expect(surface().getAttribute('data-mode')).toBe('dark');
    expect(modeButton(1).getAttribute('aria-pressed')).toBe('true');
    expect(surface().style.getPropertyValue('--c-background')).not.toBe(lightBackground);
  });

  it('applies the chosen font to the sample', () => {
    expect(surface().style.fontFamily).toContain('Roboto');
  });
});
