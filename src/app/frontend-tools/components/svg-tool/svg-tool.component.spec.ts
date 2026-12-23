import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ToolInputService } from '../../../shared/services/tool-input.service';
import { SvgToolComponent } from './svg-tool.component';

describe('SvgToolComponent', () => {
  let fixture: ComponentFixture<SvgToolComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent ?? '';
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const type = async (value: string) => {
    const area = host().querySelector<HTMLTextAreaElement>('#svg-input')!;
    area.value = value;
    area.dispatchEvent(new Event('input'));
    await settle();
  };
  const chip = (label: string) => Array.from(host().querySelectorAll<HTMLButtonElement>('[aria-label="Clean-up steps"] button')).find(button => button.textContent?.trim() === label)!;
  const format = (label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Output format"] button')).find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SvgToolComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(SvgToolComponent);
    fixture.detectChanges();
    await settle();
  });

  it('optimizes the sample and shows the saving', () => {
    expect(host().querySelector('h1')?.textContent).toBe('SVG optimizer');
    expect(code()).toContain('viewBox="0 0 24 24"');
    expect(code()).not.toContain('inkscape');
    expect(host().querySelector('[role="status"]')?.textContent).toMatch(/% smaller/);
    expect(host().querySelectorAll('.stage img').length).toBe(2);
    expect(host().querySelector<HTMLImageElement>('.stage img')?.src.startsWith('data:image/svg+xml;base64,')).toBeTrue();
  });

  it('shows the parse error and no preview for bad input', async () => {
    await type('<svg><path></svg>');
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('not valid XML');
    expect(host().querySelector('.stage img')).toBeNull();
    expect(host().querySelector('.code')).toBeNull();
  });

  it('applies a clean-up step only while it is pressed', async () => {
    expect(chip('Unused ids').getAttribute('aria-pressed')).toBe('false');
    expect(code()).toContain('id="layer1"');
    chip('Unused ids').click();
    await settle();
    expect(chip('Unused ids').getAttribute('aria-pressed')).toBe('true');
    expect(code()).not.toContain('id="layer1"');
  });

  it('follows the decimals slider', async () => {
    const slider = host().querySelector<HTMLInputElement>('#svg-precision')!;
    slider.value = '0';
    slider.dispatchEvent(new Event('input'));
    await settle();
    expect(code()).toContain('stroke-width="2"');
  });

  it('writes the other formats', async () => {
    format('Data URI');
    expect(code().startsWith('data:image/svg+xml,%3Csvg')).toBeTrue();
    format('Base64');
    expect(code().startsWith('data:image/svg+xml;base64,')).toBeTrue();
    format('CSS');
    expect(code().startsWith('background-image: url("data:image/svg+xml,')).toBeTrue();
    format('JSX');
    expect(code()).toContain('export default function Icon(props) {');
    expect(code()).toContain('strokeWidth="1.5"');
    format('TSX');
    expect(code()).toContain('props: SVGProps<SVGSVGElement>');
  });

  it('names the React component from the field', async () => {
    format('JSX');
    const field = host().querySelector<HTMLInputElement>('.option--name input')!;
    field.value = 'star-icon';
    field.dispatchEvent(new Event('input'));
    await settle();
    expect(code()).toContain('function StarIcon(props)');
    expect(host().querySelector('.option--name .status')?.textContent).toContain('StarIcon');
  });

  it('clears the input and brings back the sample', async () => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('.actions button')).find(button => button.textContent?.trim() === 'Clear')!.click();
    await settle();
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('Paste an SVG');
    Array.from(host().querySelectorAll<HTMLButtonElement>('.actions button')).find(button => button.textContent?.trim() === 'Sample')!.click();
    await settle();
    expect(code()).toContain('<svg');
  });

  it('reads a chosen file', async () => {
    const picker = host().querySelector<HTMLInputElement>('input[type="file"]')!;
    const transfer = new DataTransfer();
    transfer.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="5" height="5"/></svg>'], 'a.svg', { type: 'image/svg+xml' }));
    picker.files = transfer.files;
    picker.dispatchEvent(new Event('change'));
    await new Promise(resolve => setTimeout(resolve, 100));
    await settle();
    expect(host().querySelector<HTMLTextAreaElement>('#svg-input')?.value).toContain('<rect width="5"');
    expect(code()).toContain('viewBox="0 0 10 10"');
  });

  it('takes markup sent from a suggestion', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>';
    TestBed.inject(ToolInputService).send('/frontend/svg', { text: svg });
    TestBed.tick();
    await settle();
    expect(host().querySelector<HTMLTextAreaElement>('#svg-input')?.value).toBe(svg);
    expect(code()).toContain('viewBox="0 0 10 10"');
  });
});
