import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { ViewportComponent } from './viewport.component';

describe('ViewportComponent', () => {
  let fixture: ComponentFixture<ViewportComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const tiles = (block: string) =>
    Array.from(host().querySelectorAll(`#${block} ~ app-copy-tile, section[aria-labelledby="${block}"] app-copy-tile`)).map(tile => `${tile.querySelector('.tile-label')?.textContent} ${tile.querySelector('.tile-value')?.textContent}`);
  const field = (label: string) =>
    Array.from(host().querySelectorAll<HTMLLabelElement>('label.option')).find(item => item.textContent?.includes(label))!.querySelector('input')!;
  const type = async (label: string, value: string) => {
    const input = field(label);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewportComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(ViewportComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('converts 100px against a 1440 by 900 viewport', () => {
    expect(host().querySelector('h1')?.textContent).toBe('Viewport and DPI');
    expect(tiles('viewport-units')).toEqual(['px 100px', 'vw 6.9444vw', 'vh 11.1111vh', 'vmin 11.1111vmin', 'vmax 6.9444vmax']);
  });

  it('follows the viewport size and the unit of the value', async () => {
    await type('Viewport width', '1000');
    await type('Viewport height', '500');
    await type('Value', '10');
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Value is in"] button')).find(button => button.textContent?.trim() === 'vw')!.click();
    fixture.detectChanges();
    expect(tiles('viewport-units')[0]).toBe('px 100px');
    expect(tiles('viewport-units')[3]).toBe('vmin 20vmin');
  });

  it('works out density for the sample phone', () => {
    expect(tiles('viewport-density')).toEqual(['Pixels per inch 457.25', 'CSS viewport 844 x 390', 'Android bucket xxhdpi (3x)', 'iOS image scale @3x']);
  });

  it('gives the pixels of an A4 page at 300 DPI and follows the paper choice', async () => {
    expect(tiles('viewport-print')[0]).toBe('Pixels needed 2480 x 3508');
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Paper"] button')).find(button => button.textContent?.trim() === 'A5')!.click();
    fixture.detectChanges();
    expect(tiles('viewport-print')[0]).toBe('Pixels needed 1748 x 2480');
    await type('Resolution', '150');
    expect(tiles('viewport-print')[0]).toBe('Pixels needed 874 x 1240');
  });

  it('shows a message when a size is not valid', async () => {
    await type('Viewport width', '0');
    expect(host().querySelector('section[aria-labelledby="viewport-units"] [role="alert"]')).not.toBeNull();
  });
});
