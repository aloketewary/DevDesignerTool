import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { SCALE_STEPS } from '../../utils/fluid-type';
import { FluidTypeComponent } from './fluid-type.component';

describe('FluidTypeComponent', () => {
  let fixture: ComponentFixture<FluidTypeComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const codes = () => Array.from(host().querySelectorAll('.code')).map(node => node.textContent?.trim());
  const type = async (index: number, value: string) => {
    const field = host().querySelectorAll<HTMLInputElement>('input[type="number"]')[index];
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FluidTypeComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(FluidTypeComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('shows the base clamp and one row per step', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Fluid type');
    expect(codes()[0]).toBe('font-size: clamp(1rem, 0.4167vw + 0.9167rem, 1.25rem);');
    expect(host().querySelectorAll('.scale tbody tr').length).toBe(SCALE_STEPS.length);
    expect(codes()[1]?.startsWith(':root {')).toBeTrue();
  });

  it('recalculates when a size changes', async () => {
    await type(1, '24');
    expect(codes()[0]).toBe('font-size: clamp(1rem, 0.8333vw + 0.8333rem, 1.5rem);');
  });

  it('warns when text grows more than 2.5 times', async () => {
    await type(1, '50');
    expect(host().querySelector('[role="status"].error')?.textContent).toContain('WCAG 1.4.4');
  });

  it('shows the problem instead of results when the viewports are wrong', async () => {
    await type(3, '300');
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('wider');
    expect(host().querySelector('.code')).toBeNull();
  });

  it('shows the size at the preview viewport', () => {
    const slider = host().querySelector<HTMLInputElement>('#fluid-viewport')!;
    slider.value = '1280';
    slider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host().querySelector('.scale tbody tr:nth-child(3) td:nth-child(4)')?.textContent).toBe('20px');
  });
});
