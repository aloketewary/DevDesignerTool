import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { BorderRadiusComponent } from './border-radius.component';

describe('BorderRadiusComponent', () => {
  let fixture: ComponentFixture<BorderRadiusComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const slide = (id: string, value: string) => {
    const slider = host().querySelector<HTMLInputElement>(`#${id}`)!;
    slider.value = value;
    slider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const buttonByText = (text: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.trim() === text)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BorderRadiusComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(BorderRadiusComponent);
    fixture.detectChanges();
  });

  it('starts with a soft radius on every corner', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Border radius');
    expect(code()).toBe('border-radius: 12px;');
    expect(host().querySelectorAll('.group').length).toBe(4);
  });

  it('moves every corner while corners are linked', () => {
    slide('radius-0-h', '30');
    expect(code()).toBe('border-radius: 30px;');
  });

  it('changes one corner when corners are unlinked, and one axis when axes are unlinked', () => {
    buttonByText('Link corners').click();
    buttonByText('Circular corners').click();
    fixture.detectChanges();
    slide('radius-1-h', '40');
    expect(code()).toBe('border-radius: 12px 40px 12px 12px / 12px;');
  });

  it('applies a preset and its unit', () => {
    buttonByText('Blob').click();
    fixture.detectChanges();
    expect(code()).toBe('border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%;');
    expect(host().querySelector<HTMLInputElement>('#radius-0-h')?.max).toBe('100');
  });

  it('switches to a Tailwind class', () => {
    host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Output format"] button')[1].click();
    fixture.detectChanges();
    expect(code()).toBe('rounded-[12px]');
  });
});
