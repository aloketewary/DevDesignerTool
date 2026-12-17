import { BreakpointObserver } from '@angular/cdk/layout';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { IconComponent } from './icon.component';

const lists = [
  { name: 'Google Material Icons', desc: 'd', author: 'a', icon: '', for: 'material' },
  { name: 'Font Awesome Icons', desc: 'd', author: 'a', icon: '', for: 'fa' }
];
const categories = [
  { name: 'action', key: 'action', icons: [
    { id: '1', ligature: 'home', name: 'home', keywords: ['house'], codepoint: '', group_id: '' },
    { id: '2', ligature: 'search', name: 'search', keywords: ['find'], codepoint: '', group_id: '' }
  ] }
];

describe('IconComponent', () => {
  let fixture: ComponentFixture<IconComponent>;
  let component: IconComponent;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(ui: Partial<Record<'getIconsList' | 'getIconsData', () => unknown>>) {
    await TestBed.configureTestingModule({
      imports: [IconComponent],
      providers: [
        provideTaiga(),
        provideTranslateService(),
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false }) } },
        { provide: UiService, useValue: { getIconsList: () => of(lists), getIconsData: () => of(categories), ...ui } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(IconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders one button per icon once data is loaded', async () => {
    await create({});
    expect(host().querySelectorAll('button.icon-pack__icon').length).toBe(2);
  });

  it('filters icons by keyword and shows an empty state when nothing matches', async () => {
    await create({});
    component.searchVal.set('house');
    fixture.detectChanges();
    const tiles = host().querySelectorAll('button.icon-pack__icon');
    expect(tiles.length).toBe(1);
    expect(tiles[0].getAttribute('aria-label')).toBe('home');
    component.searchVal.set('zzz');
    fixture.detectChanges();
    expect(host().textContent).toContain('No icons match your search');
  });

  it('shows a details panel for the selected icon and clears it when selected again', async () => {
    await create({});
    const icon = categories[0].icons[0];
    component.selectIcon(icon);
    fixture.detectChanges();
    expect(host().querySelector('.details-title')?.textContent).toContain('home');
    component.selectIcon(icon);
    fixture.detectChanges();
    expect(host().querySelector('.details-title')).toBeNull();
  });

  it('shows an error state with retry when the collections fail to load', async () => {
    await create({ getIconsList: () => throwError(() => new Error('boom')) });
    expect(host().textContent).toContain('Could not load icons');
  });

  it('shows an error state when a collection fails to load', async () => {
    await create({ getIconsData: () => throwError(() => new Error('boom')) });
    expect(host().textContent).toContain('Could not load this collection');
  });

  it('draws svg collections inline from the icon markup', async () => {
    const svgList = { name: 'Lucide', desc: 'd', author: 'a', icon: '', for: 'lucide', format: 'svg', data: 'x' };
    const svgCategories = [{ name: 'all', key: 'all', icons: [
      { id: 's1', ligature: 'house', name: 'house', keywords: ['home'], codepoint: '', group_id: 'all',
        svg: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>' }
    ] }];
    await create({ getIconsList: () => of([svgList]), getIconsData: () => of(svgCategories) });
    expect(host().querySelector('button.icon-pack__icon .svg-glyph svg')).not.toBeNull();
    expect(host().querySelector('button.icon-pack__icon .material-icons')).toBeNull();
  });
});
