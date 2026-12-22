import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { AspectRatioComponent } from './aspect-ratio.component';

describe('AspectRatioComponent', () => {
  let fixture: ComponentFixture<AspectRatioComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const tiles = () => Array.from(host().querySelectorAll('app-copy-tile')).map(tile => `${tile.querySelector('.tile-label')?.textContent} ${tile.querySelector('.tile-value')?.textContent}`);
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const type = async (label: string, value: string) => {
    const input = Array.from(host().querySelectorAll<HTMLLabelElement>('label.option')).find(item => item.textContent?.includes(label))!.querySelector('input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const chip = (label: string) => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label^="Common ratios"] button')).find(button => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AspectRatioComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(AspectRatioComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('reduces 1920 x 1080 to 16:9', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Aspect ratio');
    expect(tiles()).toEqual(['Ratio 16:9', 'Decimal 1.7778', 'Common ratio 16:9']);
    expect(code()).toBe('aspect-ratio: 16 / 9;');
    expect(host().querySelector('[aria-pressed="true"]')?.textContent?.trim()).toBe('16:9');
  });

  it('says how far an odd size is from the nearest common ratio', async () => {
    await type('Width (px)', '1366');
    await type('Height (px)', '768');
    expect(tiles()[0]).toBe('Ratio 683:384');
    expect(tiles()[2]).toBe('Nearest common ratio 16:9');
    expect(code()).toBe('aspect-ratio: 1.7786;');
    expect(host().querySelector('.status')?.textContent).toContain('% away');
  });

  it('sets the height from a common ratio and keeps the width', () => {
    chip('4:3');
    expect(tiles()[0]).toBe('Ratio 4:3');
  });

  it('sets the height from a typed ratio and flags text it cannot read', async () => {
    await type('Or type a ratio', '5:2');
    expect(tiles()[0]).toBe('Ratio 5:2');
    await type('Or type a ratio', 'wide');
    expect(host().querySelector('[role="alert"]')).not.toBeNull();
  });

  it('scales along the ratio in both directions', async () => {
    const statuses = () => Array.from(host().querySelectorAll('[role="status"]')).map(node => node.textContent?.trim());
    expect(statuses()).toEqual(['Height: 720px', 'Width: 1280px']);
    await type('Scale to width', '800');
    expect(statuses()[0]).toBe('Height: 450px');
  });

  it('switches to Tailwind and lists sizes', () => {
    host().querySelectorAll<HTMLButtonElement>('tui-segmented[aria-label="Output format"] button')[1].click();
    fixture.detectChanges();
    expect(code()).toBe('aspect-video');
    expect(host().querySelectorAll('.sizes tbody tr').length).toBe(8);
    expect(host().querySelector('.sizes tbody tr:nth-child(1) td')?.textContent).toBe('180px');
  });

  it('shows a message when the size is missing', async () => {
    await type('Width (px)', '0');
    expect(host().querySelector('[role="alert"]')?.textContent).toContain('above 0');
    expect(host().querySelector('app-copy-tile')).toBeNull();
  });
});
