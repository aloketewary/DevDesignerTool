import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { DEFAULT_WINDOW_MODELS } from '../../utils/context-window';
import { ContextWindowComponent } from './context-window.component';

describe('ContextWindowComponent', () => {
  let fixture: ComponentFixture<ContextWindowComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const rows = () => host().querySelectorAll('.win');
  const row = (label: string) => Array.from(rows()).find(el => el.querySelector('.win-name')?.textContent === label)!;
  const settle = async (ms = 900) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    fixture.detectChanges();
  };
  const type = (id: string, value: string) => {
    const field = host().querySelector<HTMLTextAreaElement>(`#window-${id}`)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const action = (label: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('.options button')).find(button => button.textContent!.trim() === label)!;
  const chip = (label: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('.models button')).find(button => button.textContent!.trim() === label)!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ContextWindowComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(ContextWindowComponent);
    fixture.detectChanges();
  });

  it('shows a bar for each default model before anything is typed', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Context window');
    expect(rows().length).toBe(DEFAULT_WINDOW_MODELS.length);
    expect(host().querySelectorAll('.seg').length).toBe(rows().length);
    expect(host().querySelector('.status')?.textContent).toContain('0 tokens');
    expect(host().querySelectorAll('.warning').length).toBe(0);
  });

  it('counts each part and stacks them in the bar', async () => {
    type('system', 'You are a helpful assistant.');
    type('rag', 'Refunds are issued within five business days. '.repeat(50));
    await settle();
    const counts = Array.from(host().querySelectorAll('.count'), el => el.textContent!.trim());
    expect(counts[0]).not.toBe('0 tokens');
    expect(counts[1]).toBe('0 tokens');
    expect(counts[2]).not.toBe('0 tokens');
    const first = rows()[0];
    expect(first.querySelectorAll('.seg--system').length).toBe(1);
    expect(first.querySelectorAll('.seg--rag').length).toBe(1);
    expect(first.querySelectorAll('.seg--tools').length).toBe(0);
    expect(first.querySelectorAll('.seg--reserve').length).toBe(1);
    expect(first.querySelector('.bar')?.getAttribute('aria-label')).toContain('RAG chunks');
  });

  it('adds and removes a model with its button', () => {
    const before = rows().length;
    chip('GPT-4o mini').click();
    fixture.detectChanges();
    expect(rows().length).toBe(before + 1);
    expect(chip('GPT-4o mini').getAttribute('aria-pressed')).toBe('true');
    chip('GPT-4o mini').click();
    fixture.detectChanges();
    expect(rows().length).toBe(before);
  });

  it('warns about the long-prompt rate and an overflowing window', async () => {
    type('history', 'word '.repeat(70_000));
    await settle(1500);
    // About 70,000 tokens in the OpenAI count and about 105,000 in the estimated Claude count.
    const haiku = row('Claude Haiku 5.5');
    expect(haiku.querySelector('.warning--tier')?.textContent).toContain('long-prompt rate');
    expect(haiku.querySelector('.tier')).not.toBeNull();
    expect(haiku.querySelector('.win-meta')?.textContent).toContain('~');
    const gpt4o = row('GPT-4o');
    expect(gpt4o.querySelector('.result')?.textContent).toBe('Fits');
    expect(gpt4o.querySelector('.warning')).toBeNull();
    expect(host().querySelector('.status')?.textContent).toContain('1 of 6 models has a warning');
  });

  it('shows the part of the bar that is past the window when the request is too long', async () => {
    type('rag', 'word '.repeat(150_000));
    await settle(2000);
    const gpt4o = row('GPT-4o');
    expect(gpt4o.querySelector('.result')?.textContent).toBe('Too long');
    expect(gpt4o.querySelector('.overflow')).not.toBeNull();
    expect(gpt4o.querySelector('.limit')).not.toBeNull();
    expect(gpt4o.querySelector('.warning--over')?.textContent).toContain('tokens over the window');
  });

  it('warns when the reply reserve does not fit', async () => {
    type('rag', 'word '.repeat(120_000));
    await settle(1500);
    const field = host().querySelector<HTMLInputElement>('input[type="number"]')!;
    field.value = '20000';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(row('GPT-4o').querySelector('.result')?.textContent).toBe('Tight');
  });

  it('fills a sample request and clears it again', async () => {
    action('Sample request').click();
    await settle(1500);
    expect(host().querySelector('.status')?.textContent).not.toContain(' 0 tokens in');
    action('Clear').click();
    await settle(200);
    expect(host().querySelector('.status')?.textContent).toContain(' 0 tokens in');
  });
});
