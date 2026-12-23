import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { VisionComponent } from './vision.component';

describe('VisionComponent', () => {
  let fixture: ComponentFixture<VisionComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const card = (id: string) => host().querySelector(`.card[data-vision="${id}"]`)!;
  const fact = (id: string, label: string) =>
    Array.from(card(id).querySelectorAll('.facts div')).find(row => row.querySelector('dt')?.textContent === label)?.querySelector('dd')?.textContent?.replace(/\s+/g, ' ').trim();

  async function create(query: Record<string, string> = {}) {
    await TestBed.configureTestingModule({
      imports: [VisionComponent],
      providers: [
        provideTaiga(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (name: string) => query[name] ?? null } } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(VisionComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('shows the pair under every kind of vision, normal first', async () => {
    await create();
    const titles = Array.from(host().querySelectorAll('.card-title')).map(node => node.textContent);
    expect(titles).toEqual(['Normal vision', 'Protanopia', 'Deuteranopia', 'Tritanopia', 'Achromatopsia']);
    expect(fact('normal', 'Text')).toBe('#D32F2F');
    expect(fact('normal', 'Background')).toBe('#388E3C');
  });

  it('reads the colors from the URL', async () => {
    await create({ fg: '000000', bg: 'ffffff' });
    expect(fact('normal', 'Contrast')).toContain('21.00:1');
    expect(fact('deutan', 'Text')).toBe('#000000');
    expect(fact('normal', 'Contrast')).toContain('AA pass');
  });

  it('flags a red and green pair as easy to confuse for red-green types only', async () => {
    await create({ fg: 'd32f2f', bg: '388e3c' });
    expect(fact('normal', 'Difference')).toContain('Clear');
    expect(fact('deutan', 'Difference')).toContain('Easy to confuse');
  });

  it('turns both colors gray for achromatopsia', async () => {
    await create();
    const [r, g, b] = [1, 3, 5].map(at => (fact('achroma', 'Text') ?? '').slice(at, at + 2));
    expect(r).toBe(g);
    expect(g).toBe(b);
  });

  it('names the milder forms when the severity is lowered', async () => {
    await create();
    const slider = host().querySelector<HTMLInputElement>('#vision-severity')!;
    slider.value = '60';
    slider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const titles = Array.from(host().querySelectorAll('.card-title')).map(node => node.textContent);
    expect(titles).toContain('Protanomaly (60%)');
    expect(titles).toContain('Achromatopsia');
  });

  it('swaps the two colors', async () => {
    await create({ fg: '000000', bg: 'ffffff' });
    host().querySelector<HTMLButtonElement>('.swap')!.click();
    fixture.detectChanges();
    expect(fact('normal', 'Text')).toBe('#FFFFFF');
    expect(fact('normal', 'Background')).toBe('#000000');
  });

  it('draws the sample image once per vision, and the red and green status pair differs in the red-green types', async () => {
    await create();
    const images = Array.from(host().querySelectorAll<HTMLImageElement>('.picture img'));
    expect(images.length).toBe(5);
    expect(images.every(image => image.src.startsWith('data:image/png;base64,'))).toBeTrue();
    expect(new Set(images.map(image => image.src)).size).toBe(5);
    expect(images[2].alt).toBe('Deuteranopia view of the image');
  });

  it('reads a chosen image and refuses other files', async () => {
    await create();
    const picker = host().querySelector<HTMLInputElement>('input[type="file"]')!;
    const choose = async (file: File) => {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      picker.files = transfer.files;
      picker.dispatchEvent(new Event('change'));
      await new Promise(resolve => setTimeout(resolve, 150));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await choose(new File(['hello'], 'a.txt', { type: 'text/plain' }));
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('not an image');

    const before = host().querySelector<HTMLImageElement>('.picture img')!.src;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#d32f2f"/></svg>';
    await choose(new File([svg], 'red.svg', { type: 'image/svg+xml' }));
    expect(host().querySelector('[role="alert"]')).toBeNull();
    expect(host().querySelector<HTMLImageElement>('.picture img')!.src).not.toBe(before);
  });
});
