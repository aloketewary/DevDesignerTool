import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { UnitsComponent } from './units.component';

describe('UnitsComponent', () => {
  let fixture: ComponentFixture<UnitsComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const tiles = () => Array.from(host().querySelectorAll('app-copy-tile')).map(tile => `${tile.querySelector('.tile-label')?.textContent} ${tile.querySelector('.tile-value')?.textContent}`);
  const type = async (selector: string, value: string) => {
    const field = host().querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnitsComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(UnitsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('converts 24px to every unit', () => {
    expect(host().querySelector('h1')?.textContent).toBe('px, rem and em');
    expect(tiles()).toEqual(['px 24px', 'rem 1.5rem', 'em 1.5em', 'pt 18pt', '% 150%']);
  });

  it('follows a custom root size', async () => {
    await type('input[type="number"]', '10');
    expect(tiles()[1]).toBe('rem 2.4rem');
  });

  it('converts from another unit', () => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="From"] button')).find(button => button.textContent?.trim() === 'rem')!.click();
    fixture.detectChanges();
    expect(tiles()[0]).toBe('px 384px');
  });

  it('shows a message and no results for a bad root size', async () => {
    await type('input[type="number"]', '0');
    expect(host().querySelector('[role="alert"]')).not.toBeNull();
    expect(host().querySelector('app-copy-tile')).toBeNull();
  });

  it('rewrites px in the CSS box and keeps 1px', () => {
    const output = host().querySelector('.code')?.textContent ?? '';
    expect(output).toContain('padding: 1.5rem 1rem;');
    expect(output).toContain('border: 1px solid #ccc;');
    expect(host().querySelector('[role="status"]')?.textContent).toContain('4 lengths converted');
  });

  it('lists common sizes', () => {
    expect(host().querySelectorAll('.ref tbody tr').length).toBe(12);
    expect(host().querySelector('.ref tbody tr:nth-child(4) td')?.textContent).toBe('1rem');
  });
});
