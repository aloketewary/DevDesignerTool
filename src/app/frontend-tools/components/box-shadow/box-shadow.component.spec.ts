import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTaiga } from '@taiga-ui/core';
import { provideTranslateService } from '@ngx-translate/core';
import { BoxShadowComponent } from './box-shadow.component';

describe('BoxShadowComponent', () => {
  let fixture: ComponentFixture<BoxShadowComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const buttonByText = (text: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.trim() === text)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoxShadowComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(BoxShadowComponent);
    fixture.detectChanges();
  });

  it('starts with the soft preset and shows it as CSS', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Box shadow');
    expect(code()).toBe('box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);');
    expect(host().querySelector<HTMLElement>('.sample')?.style.boxShadow).toContain('12px');
  });

  it('updates the output when a slider moves', () => {
    const blur = host().querySelector<HTMLInputElement>('#shadow-0-blur')!;
    blur.value = '30';
    blur.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(code()).toBe('box-shadow: 0 4px 30px rgba(0, 0, 0, 0.12);');
  });

  it('adds and removes layers, and stops at the limit', () => {
    buttonByText('Add layer').click();
    fixture.detectChanges();
    expect(host().querySelectorAll('.layer').length).toBe(2);
    expect(code()).toContain('box-shadow:\n');
    for (let i = 0; i < 10; i++) {
      buttonByText('Add layer').click();
      fixture.detectChanges();
    }
    expect(host().querySelectorAll('.layer').length).toBe(6);
    expect(buttonByText('Add layer').disabled).toBeTrue();
    host().querySelector<HTMLButtonElement>('[aria-label="Remove layer 1"]')!.click();
    fixture.detectChanges();
    expect(host().querySelectorAll('.layer').length).toBe(5);
  });

  it('switches to a Tailwind class', () => {
    const segments = host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Output format"] button');
    segments[1].click();
    fixture.detectChanges();
    expect(code()).toBe('shadow-[0_4px_12px_rgba(0,0,0,0.12)]');
  });

  it('loads an existing shadow and reports one it cannot read', () => {
    const field = host().querySelector<HTMLInputElement>('#shadow-source')!;
    field.value = 'inset 0 2px 4px #ff0000';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    buttonByText('Load').click();
    fixture.detectChanges();
    expect(code()).toBe('box-shadow: inset 0 2px 4px #ff0000;');
    expect(host().querySelector('[role="alert"]')).toBeNull();

    field.value = '0 0 var(--x) red';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    buttonByText('Load').click();
    fixture.detectChanges();
    expect(host().querySelector('[role="alert"]')).not.toBeNull();
    expect(code()).toBe('box-shadow: inset 0 2px 4px #ff0000;');
  });
});
