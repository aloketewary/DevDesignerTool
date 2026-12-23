import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { MAX_STOPS } from '../../utils/gradient';
import { GradientComponent } from './gradient.component';

describe('GradientComponent', () => {
  let fixture: ComponentFixture<GradientComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const buttonByText = (text: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.trim() === text)!;
  const segment = (label: string, index: number) => {
    host().querySelectorAll<HTMLButtonElement>(`tui-segmented[aria-label="${label}"] button`)[index].click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GradientComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(GradientComponent);
    fixture.detectChanges();
  });

  it('starts with the sunset preset', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Gradient');
    expect(code()).toBe('background: linear-gradient(135deg, #f97316 0%, #ec4899 55%, #6366f1 100%);');
    expect(host().querySelectorAll('.group fieldset, fieldset.group').length).toBe(3);
  });

  it('changes the angle', () => {
    const angle = host().querySelector<HTMLInputElement>('#gradient-angle')!;
    angle.value = '45';
    angle.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(code()).toContain('linear-gradient(45deg,');
  });

  it('switches type and hides the angle for radial', () => {
    segment('Gradient type', 1);
    expect(code()).toContain('radial-gradient(circle,');
    expect(host().querySelector('#gradient-angle')).toBeNull();
    segment('Gradient type', 2);
    expect(code()).toContain('conic-gradient(from 135deg,');
  });

  it('blends in OKLCH when asked', () => {
    segment('Color space', 1);
    expect(code()).toContain('135deg in oklch');
  });

  it('adds stops up to the limit and keeps at least two', () => {
    for (let i = 0; i < 10; i++) {
      buttonByText('Add stop').click();
      fixture.detectChanges();
    }
    expect(host().querySelectorAll('fieldset.group').length).toBe(MAX_STOPS);
    expect(buttonByText('Add stop').disabled).toBeTrue();
    for (let i = 0; i < 10; i++) {
      host().querySelector<HTMLButtonElement>('[aria-label="Remove stop 1"]')!.click();
      fixture.detectChanges();
    }
    expect(host().querySelectorAll('fieldset.group').length).toBe(2);
  });

  it('switches to a Tailwind class', () => {
    segment('Output format', 1);
    expect(code()?.startsWith('bg-[linear-gradient(135deg,#f97316_0%')).toBeTrue();
  });
});
