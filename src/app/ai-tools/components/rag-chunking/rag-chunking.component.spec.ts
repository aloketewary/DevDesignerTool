import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { RagChunkingComponent } from './rag-chunking.component';

describe('RagChunkingComponent', () => {
  let fixture: ComponentFixture<RagChunkingComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const settle = async (ms = 300) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    fixture.detectChanges();
  };
  const type = (id: string, value: string) => {
    const field = host().querySelector<HTMLInputElement | HTMLTextAreaElement>(id)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const numbers = () => host().querySelectorAll<HTMLInputElement>('input[type="number"]');
  const setNumber = (index: number, value: string) => {
    const field = numbers()[index];
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const unitButton = (label: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('app-choice-group button')).find(button => button.textContent!.trim().startsWith(label))!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RagChunkingComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(RagChunkingComponent);
    fixture.detectChanges();
  });

  it('asks for a document before anything is split', () => {
    expect(host().querySelector('h1')?.textContent).toBe('RAG chunking');
    expect(host().querySelector('.status')?.textContent).toContain('Paste a document');
    expect(host().querySelector('.doc')).toBeNull();
  });

  it('splits by characters and shows each chunk with its overlap', async () => {
    type('#chunks-input', 'abcdefghij');
    setNumber(0, '4');
    setNumber(1, '1');
    await settle();
    expect(host().querySelector('.status')?.textContent).toContain('3 chunks from 10 characters');
    expect(Array.from(host().querySelectorAll('.chunk-text'), el => el.textContent)).toEqual(['abcd', 'defg', 'ghij']);
    expect(host().querySelector('.doc')?.textContent).toContain('abcdefghij');
    expect(host().querySelectorAll('.seg--overlap').length).toBe(2);
    expect(host().querySelectorAll('.chunk')[1].textContent).toContain('Repeats 1 character of the previous chunk');
  });

  it('keeps the document text intact in the highlight view', async () => {
    type('#chunks-input', 'one two three four');
    setNumber(0, '7');
    setNumber(1, '2');
    await settle();
    const text = Array.from(host().querySelectorAll('.seg'), seg => (seg.textContent ?? '').replace(/^\d+(?=.)/, '')).join('');
    expect(text.replace(/\s/g, '')).toContain('onetwothreefour');
  });

  it('warns about chunks that start inside a word', async () => {
    type('#chunks-input', 'First sentence. Second one here.');
    setNumber(0, '20');
    setNumber(1, '0');
    await settle();
    expect(host().querySelector('.status')?.textContent).toContain('1 start inside a word');
    expect(host().querySelector('.flag--warn')).not.toBeNull();
  });

  it('splits by words', async () => {
    type('#chunks-input', 'one two three four five');
    unitButton('Words').click();
    fixture.detectChanges();
    setNumber(0, '2');
    setNumber(1, '1');
    await settle();
    expect(host().querySelector('.status')?.textContent).toContain('4 chunks from 5 words');
    expect(host().querySelector('.status')?.textContent).toContain('0 start inside a word');
  });

  it('caps an overlap that is not smaller than the size', async () => {
    type('#chunks-input', 'abcdefghij');
    setNumber(0, '4');
    setNumber(1, '9');
    await settle();
    expect(host().querySelector('.note')?.textContent).toContain('smaller than the chunk size, so 3 is used');
  });

  it('splits by o200k tokens once the tokenizer has loaded', async () => {
    type('#chunks-input', 'Hello world, this is a short sentence for the token splitter.');
    unitButton('Tokens').click();
    fixture.detectChanges();
    setNumber(0, '4');
    setNumber(1, '0');
    await settle(900);
    expect(host().querySelector('.status')?.textContent).toMatch(/\d+ chunks from \d+ tokens/);
    expect(Array.from(host().querySelectorAll('.chunk-text'), el => el.textContent).join('')).toBe('Hello world, this is a short sentence for the token splitter.');
  });

  it('refuses settings that would make thousands of chunks', async () => {
    type('#chunks-input', 'x'.repeat(4000));
    setNumber(0, '1');
    setNumber(1, '0');
    await settle();
    expect(host().querySelector('.status')?.textContent).toContain('These settings make 4,000 chunks');
    expect(host().querySelector('.doc')).toBeNull();
  });

  it('fills the sample text and lists the first 50 chunks with a button for more', async () => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('.io button')).find(button => button.textContent!.trim() === 'Sample text')!.click();
    fixture.detectChanges();
    setNumber(0, '10');
    setNumber(1, '0');
    await settle();
    expect(host().querySelectorAll('.chunk').length).toBe(50);
    const more = host().querySelector<HTMLButtonElement>('.more')!;
    more.click();
    fixture.detectChanges();
    expect(host().querySelectorAll('.chunk').length).toBeGreaterThan(50);
  });
});
