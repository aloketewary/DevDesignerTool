import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { GridBuilderComponent } from './grid-builder.component';

describe('GridBuilderComponent', () => {
  let fixture: ComponentFixture<GridBuilderComponent>;
  const host = (): HTMLElement => fixture.nativeElement;
  const code = () => host().querySelector('.code')?.textContent?.trim();
  const grid = () => host().querySelector<HTMLElement>('.grid')!;
  const buttonByText = (text: string) =>
    Array.from(host().querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent?.trim() === text)!;
  const slide = (id: string, value: string) => {
    const slider = host().querySelector<HTMLInputElement>(`#${id}`)!;
    slider.value = value;
    slider.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const typeTracks = async (id: string, value: string) => {
    const field = host().querySelector<HTMLInputElement>(`#${id}`)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GridBuilderComponent],
      providers: [provideTaiga(), provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(GridBuilderComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('starts with three equal columns and six items', () => {
    expect(host().querySelector('h1')?.textContent).toBe('CSS Grid');
    expect(host().querySelectorAll('.grid-item').length).toBe(6);
    expect(code()).toBe('.container {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 12px;\n}');
    expect(grid().style.gridTemplateColumns).toContain('repeat(3');
  });

  it('reads typed tracks and shows a message for ones it cannot read', async () => {
    await typeTracks('grid-columns', '240px 1fr');
    expect(code()).toContain('grid-template-columns: 240px 1fr;');
    await typeTracks('grid-columns', 'minmax(100px, 1fr)');
    expect(host().querySelector('#grid-columns-error')).not.toBeNull();
    expect(code()).toContain('grid-template-columns: 240px 1fr;');
  });

  it('sets equal columns and rows from the sliders', async () => {
    slide('grid-column-count', '5');
    slide('grid-row-count', '2');
    expect(code()).toContain('grid-template-columns: repeat(5, 1fr);');
    expect(code()).toContain('grid-template-rows: repeat(2, 1fr);');
    expect(host().querySelectorAll('.cell').length).toBe(10);
  });

  it('places the selected item across tracks', () => {
    host().querySelectorAll<HTMLButtonElement>('.grid-item')[1].click();
    fixture.detectChanges();
    slide('grid-colSpan', '2');
    slide('grid-rowStart', '2');
    expect(code()).toContain('.item-2 {\n  grid-column: span 2;\n  grid-row: 2;\n}');
    expect(host().querySelectorAll<HTMLElement>('.grid-item')[1].style.gridColumn).toContain('span 2');
  });

  it('loads a preset', async () => {
    buttonByText('Sidebar').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(code()).toContain('grid-template-columns: 240px 1fr;');
    expect(code()).toContain('grid-template-rows: auto 1fr;');
    expect(host().querySelectorAll('.grid-item').length).toBe(3);
    expect((host().querySelector('#grid-columns') as HTMLInputElement).value).toBe('240px 1fr');
  });

  it('switches to responsive columns', () => {
    Array.from(host().querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Columns"] button')).find(b => b.textContent?.trim() === 'Responsive')!.click();
    fixture.detectChanges();
    expect(code()).toContain('grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));');
    expect(host().querySelector('#grid-columns')).toBeNull();
  });
});
