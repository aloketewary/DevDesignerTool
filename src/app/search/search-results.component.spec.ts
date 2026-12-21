import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { SearchResultsComponent } from './search-results.component';
import { SearchGroup, SearchResult } from './search.model';

const result = (id: string, title: string): SearchResult => ({ id, group: 'icons', title, icon: '@tui.shapes', url: '/icons' });
const groups: SearchGroup[] = [
  { id: 'icons', label: 'SEARCH.GROUP.ICONS', results: [result('a', 'arrow'), result('b', 'arrow-up')] },
  { id: 'fonts', label: 'SEARCH.GROUP.FONTS', results: [result('c', 'Roboto')] }
];

@Component({
  imports: [SearchResultsComponent],
  template: '<app-search-results listId="test" [groups]="groups()" [autoActivate]="auto()" (picked)="picked.push($event)" />'
})
class HostComponent {
  groups = signal(groups);
  auto = signal(true);
  picked: SearchResult[] = [];
}

describe('SearchResultsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let list: SearchResultsComponent;
  const el = () => fixture.nativeElement as HTMLElement;
  const key = (name: string) => new KeyboardEvent('keydown', { key: name, cancelable: true });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideTaiga(), provideTranslateService()]
    }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    list = fixture.debugElement.children[0].componentInstance;
  });

  it('renders grouped options with ids that follow the list id', () => {
    const options = Array.from(el().querySelectorAll('[role="option"]'));
    expect(options.map(option => option.id)).toEqual(['test-0', 'test-1', 'test-2']);
    expect(el().querySelectorAll('[role="group"]').length).toBe(2);
  });

  it('highlights the first result when auto-activating', () => {
    expect(list.activeId()).toBe('test-0');
    expect(el().querySelector('#test-0')?.getAttribute('aria-selected')).toBe('true');
  });

  it('moves with the arrow keys and wraps around', () => {
    const down = key('ArrowDown');
    expect(list.handleKey(down)).toBeTrue();
    expect(down.defaultPrevented).toBeTrue();
    expect(list.activeId()).toBe('test-1');
    list.handleKey(key('ArrowDown'));
    list.handleKey(key('ArrowDown'));
    expect(list.activeId()).toBe('test-0');
    list.handleKey(key('ArrowUp'));
    expect(list.activeId()).toBe('test-2');
  });

  it('opens the highlighted result on Enter', () => {
    list.handleKey(key('ArrowDown'));
    expect(list.handleKey(key('Enter'))).toBeTrue();
    expect(fixture.componentInstance.picked.map(item => item.id)).toEqual(['b']);
  });

  it('leaves Enter alone when nothing is highlighted', () => {
    fixture.componentInstance.auto.set(false);
    fixture.detectChanges();
    expect(list.activeId()).toBeNull();
    expect(list.handleKey(key('Enter'))).toBeFalse();
    expect(list.handleKey(key('ArrowDown'))).toBeTrue();
    expect(list.activeId()).toBe('test-0');
  });

  it('opens a result on click and resets the highlight when the groups change', () => {
    (el().querySelector('#test-2') as HTMLElement).click();
    expect(fixture.componentInstance.picked.map(item => item.id)).toEqual(['c']);
    list.handleKey(key('ArrowDown'));
    fixture.componentInstance.groups.set([groups[1]]);
    fixture.detectChanges();
    expect(list.activeId()).toBe('test-0');
  });
});
