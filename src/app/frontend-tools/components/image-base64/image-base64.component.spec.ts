import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ImageBase64Component } from './image-base64.component';

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function pngFile(name = 'dot.png', type = 'image/png'): File {
  const bytes = Uint8Array.from(atob(PNG_1X1), char => char.charCodeAt(0));
  return new File([bytes], name, { type });
}

describe('ImageBase64Component', () => {
  let fixture: ComponentFixture<ImageBase64Component>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent ?? '';
  const settle = async (wait = 0) => {
    await new Promise(resolve => setTimeout(resolve, wait));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const choose = async (file: File) => {
    const picker = host().querySelector<HTMLInputElement>('input[type="file"]')!;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    picker.files = transfer.files;
    picker.dispatchEvent(new Event('change'));
    await settle(150);
  };
  const format = (label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Output format"] button')).find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImageBase64Component],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(ImageBase64Component);
    fixture.detectChanges();
    await settle();
  });

  it('waits for an image', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Image to Base64');
    expect(host().querySelector('.drop')).not.toBeNull();
    expect(host().querySelector('.code')).toBeNull();
  });

  it('encodes a chosen image and shows what it is', async () => {
    await choose(pngFile());
    expect(code()).toBe(`data:image/png;base64,${PNG_1X1}`);
    const facts = Array.from(host().querySelectorAll('.fact')).map(fact => `${fact.querySelector('dt')?.textContent} ${fact.querySelector('dd')?.textContent}`);
    expect(facts[0]).toBe('File dot.png');
    expect(facts).toContain('Dimensions 1 x 1 px');
    expect(host().querySelector<HTMLImageElement>('.stage img')?.src).toContain('data:image/png;base64,');
  });

  it('writes the other formats', async () => {
    await choose(pngFile());
    format('Base64');
    expect(code()).toBe(PNG_1X1);
    format('CSS');
    expect(code()).toBe(`background-image: url("data:image/png;base64,${PNG_1X1}");`);
    format('HTML');
    expect(code()).toBe(`<img src="data:image/png;base64,${PNG_1X1}" alt="" width="1" height="1">`);
  });

  it('takes the type from the extension when the browser gives none', async () => {
    await choose(pngFile('dot.png', ''));
    expect(code().startsWith('data:image/png;base64,')).toBeTrue();
  });

  it('refuses a file that is not an image', async () => {
    await choose(new File(['hello'], 'a.txt', { type: 'text/plain' }));
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('not an image');
    expect(host().querySelector('.code')).toBeNull();
  });

  it('decodes Base64 back into an image', async () => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Direction"] button')).find(button => button.textContent?.trim() === 'Base64 to image')!.click();
    fixture.detectChanges();
    const area = host().querySelector<HTMLTextAreaElement>('#image-encoded')!;
    area.value = PNG_1X1;
    area.dispatchEvent(new Event('input'));
    await settle();
    expect(host().querySelector<HTMLImageElement>('.stage img')?.src).toContain('data:image/png;base64,');
    expect(host().querySelector('.facts')?.textContent).toContain('image/png');

    area.value = 'not base64!';
    area.dispatchEvent(new Event('input'));
    await settle();
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('not valid');
    expect(host().querySelector('.stage img')).toBeNull();
  });
});
