import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { PRICE_LIST } from '../../../text-tools/utils/token-cost';
import { ContextFitComponent } from './context-fit.component';

describe('ContextFitComponent', () => {
  let fixture: ComponentFixture<ContextFitComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const rows = () => host().querySelectorAll('.fit-table tbody tr:not(.provider)');
  const settle = async () => {
    await new Promise(resolve => setTimeout(resolve, 900));
    fixture.detectChanges();
  };
  const type = (value: string) => {
    const field = host().querySelector<HTMLTextAreaElement>('#context-input')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContextFitComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(ContextFitComponent);
    fixture.detectChanges();
  });

  it('lists every model with its window before anything is typed', () => {
    expect(rows().length).toBe(PRICE_LIST.models.length);
    expect(host().querySelector('h1')?.textContent).toBe('Context fit');
    expect(host().querySelector('.summary')?.textContent).toContain('0 tokens');
  });

  it('counts the prompt and marks Claude and Gemini counts as estimates', async () => {
    type('Hello world, this is a short prompt.');
    await settle();
    expect(host().querySelector('.summary')?.textContent).not.toContain(' 0 tokens');
    expect(host().querySelector('.summary')?.textContent).toContain(`of ${PRICE_LIST.models.length} models`);
    const counts = Array.from(rows(), row => row.children[1].textContent!.trim());
    expect(counts.some(text => text.startsWith('~'))).toBeTrue();
    expect(counts.some(text => !text.startsWith('~'))).toBeTrue();
  });

  it('flags models whose window is smaller than a long prompt, and can hide them', async () => {
    type('word '.repeat(300_000));
    await settle();
    await settle();
    expect(host().querySelectorAll('.status--over').length).toBeGreaterThan(0);
    const before = rows().length;
    const buttons = host().querySelectorAll<HTMLButtonElement>('.segments button');
    buttons[1].click();
    fixture.detectChanges();
    expect(rows().length).toBeLessThan(before);
    expect(host().querySelectorAll('.status--over').length).toBe(0);
  });

  it('marks a prompt tight when it leaves less than the reply reserve', async () => {
    type('word '.repeat(300_000));
    await settle();
    await settle();
    const reserveField = host().querySelector<HTMLInputElement>('input[type="number"]')!;
    reserveField.value = '900000';
    reserveField.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host().querySelectorAll('.status--tight').length).toBeGreaterThan(0);
  });
});
