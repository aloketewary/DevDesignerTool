import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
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
      imports: [FontComponent, MatIconTestingModule],
      providers: [{ provide: UiService, useValue: { getFontsData } }]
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
