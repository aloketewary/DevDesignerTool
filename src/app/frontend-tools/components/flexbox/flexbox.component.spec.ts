import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { FlexboxComponent } from './flexbox.component';

describe('FlexboxComponent', () => {
  let fixture: ComponentFixture<FlexboxComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const choose = (group: string, label: string) => {
    const button = Array.from(host().querySelectorAll<HTMLButtonElement>(`[role="group"][aria-label="${group}"] button`)).find(item => item.textContent?.trim() === label)!;
    button.click();
    fixture.detectChanges();
  };
  const slide = (id: string, value: string) => {
    const slider = host().querySelector<HTMLInputElement>(`#${id}`)!;
    slider.value = value;
    slider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const frame = () => host().querySelector<HTMLElement>('.frame')!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FlexboxComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(FlexboxComponent);
    fixture.detectChanges();
  });

  it('starts with four items in a row', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Flexbox');
    expect(host().querySelectorAll('.flex-item').length).toBe(4);
    expect(code()).toBe('.container {\n  display: flex;\n  gap: 12px;\n}');
  });

  it('applies container choices to the preview and the code', () => {
    choose('Direction', 'Column');
    choose('Justify content', 'Center');
    expect(frame().style.flexDirection).toBe('column');
    expect(frame().style.justifyContent).toBe('center');
    expect(code()).toContain('flex-direction: column;');
    expect(code()).toContain('justify-content: center;');
  });

  it('shows Align content only when the items can wrap', () => {
    expect(host().querySelector('[role="group"][aria-label="Align content"]')).toBeNull();
    choose('Wrap', 'Wrap');
    expect(host().querySelector('[role="group"][aria-label="Align content"]')).not.toBeNull();
  });

  it('changes the number of items', () => {
    slide('flex-count', '7');
    expect(host().querySelectorAll('.flex-item').length).toBe(7);
    slide('flex-count', '2');
    expect(host().querySelectorAll('.flex-item').length).toBe(2);
  });

  it('edits the selected item only', () => {
    host().querySelectorAll<HTMLButtonElement>('.flex-item')[1].click();
    fixture.detectChanges();
    slide('flex-grow', '2');
    choose('Basis', 'Fixed');
    expect(code()).toContain('.item-2 {\n  flex: 2 1 120px;\n}');
    expect(code()).not.toContain('.item-1');
    expect(host().querySelectorAll<HTMLElement>('.flex-item')[1].style.flex).toContain('2 1 120px');
  });

  it('switches to Tailwind classes', () => {
    host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Output format"] button')[1].click();
    fixture.detectChanges();
    expect(code()).toBe('Container: flex gap-3');
  });
});
