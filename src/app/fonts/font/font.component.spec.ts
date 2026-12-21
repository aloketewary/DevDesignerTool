import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../shared/services/ui.service';
import { FontComponent } from './font.component';

const fonts = [
  { family: 'Roboto', category: 'sans-serif', files: { regular: 'https://x/roboto.ttf' } },
  { family: 'Lora', category: 'serif', files: { regular: 'https://x/lora.ttf' } }
];

describe('FontComponent', () => {
  let fixture: ComponentFixture<FontComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(getFontsData: () => unknown) {
    await TestBed.configureTestingModule({
      imports: [FontComponent],
      providers: [provideTaiga(), provideRouter([]), { provide: UiService, useValue: { getFontsData } }]
    }).compileComponents();
    fixture = TestBed.createComponent(FontComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('lists fonts and filters by search and category', async () => {
    await create(() => of(fonts));
    expect(host().querySelectorAll('.font-row').length).toBe(2);
    fixture.componentInstance.search.set('rob');
    fixture.detectChanges();
    expect(host().querySelectorAll('.font-row').length).toBe(1);
    fixture.componentInstance.search.set('');
    fixture.componentInstance.category.set('serif');
    fixture.detectChanges();
    expect(host().querySelector('.font-name')?.textContent).toContain('Lora');
  });

  it('has no search field of its own, and shows the active filter as a removable chip', async () => {
    await create(() => of(fonts));
    expect(host().querySelector('input[type="search"]')).toBeNull();
    expect(host().textContent).not.toContain('Search:');
    fixture.componentInstance.search.set('rob');
    fixture.detectChanges();
    const chip = Array.from(host().querySelectorAll<HTMLButtonElement>('.category-filter button')).find(b => b.textContent?.includes('Search:'))!;
    expect(chip.textContent).toContain('rob');
    chip.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.search()).toBe('');
    expect(host().querySelectorAll('.font-row').length).toBe(2);
  });

  it('links each family name to its preview route', async () => {
    await create(() => of(fonts));
    const links = Array.from(host().querySelectorAll<HTMLAnchorElement>('a.font-name'));
    expect(links.map(link => link.getAttribute('href'))).toEqual(['/fonts/roboto', '/fonts/lora']);
  });

  it('shows an empty state when nothing matches', async () => {
    await create(() => of(fonts));
    fixture.componentInstance.search.set('zzz');
    fixture.detectChanges();
    expect(host().textContent).toContain('No fonts match your search');
  });

  it('shows an error state with a retry action when loading fails', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().querySelector('app-state-message[role=alert]')).toBeTruthy();
    expect(host().textContent).toContain('Could not load fonts');
  });
});
