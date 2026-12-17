import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IconComponent],
      providers: [
        provideTranslateService(),
        provideNoopAnimations(),
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false }) } },
        { provide: UiService, useValue: { getIconsList: () => of(lists), getIconsData: () => of(categories) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(IconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders one button per icon once data is loaded', () => {
    expect(host().querySelectorAll('button.icon-pack__icon').length).toBe(2);
  });

  it('filters icons by keyword', () => {
    component.searchVal.set('house');
    fixture.detectChanges();
    const tiles = host().querySelectorAll('button.icon-pack__icon');
    expect(tiles.length).toBe(1);
    expect(tiles[0].getAttribute('aria-label')).toBe('home');
  });

  it('shows a details panel for the selected icon and clears it when selected again', () => {
    const icon = categories[0].icons[0] as any;
    component.selectIcon(icon);
    fixture.detectChanges();
    expect(host().querySelector('.details-title')?.textContent).toContain('home');
    component.selectIcon(icon);
    fixture.detectChanges();
    expect(host().querySelector('.details-title')).toBeNull();
  });
});
