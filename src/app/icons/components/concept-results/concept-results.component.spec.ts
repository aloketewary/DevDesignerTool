import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import locale from '../../../../assets/i18n/locale-en.json';
import iconsList from '../../../../assets/config/icons_list.json';
import { CatalogEntry, ConceptMatch } from '../../models/catalog';
import { COLLECTION_ABBREVIATIONS, ConceptResultsComponent } from './concept-results.component';

const materialEntry: CatalogEntry = {
  id: 'material-filled:arrow_forward',
  collectionId: 'material-filled',
  collectionName: 'Google Material Icons',
  libraryName: 'Material Icons',
  category: 'action',
  name: 'arrow_forward',
  ligature: 'arrow_forward',
  renderer: { kind: 'ligature', value: 'arrow_forward' },
  copyFormats: []
};
const fontAwesomeEntry: CatalogEntry = {
  id: 'fa:fa-arrow-forward',
  collectionId: 'fa',
  collectionName: 'Font Awesome 4.7 Icons',
  libraryName: 'Font Awesome 4.7',
  category: 'action',
  name: 'arrow-forward',
  ligature: 'fa-arrow-forward',
  renderer: { kind: 'font-class', value: 'fa-arrow-forward' },
  copyFormats: []
};
const svgEntry: CatalogEntry = {
  id: 'lucide:house',
  collectionId: 'lucide',
  collectionName: 'Lucide',
  libraryName: 'Lucide',
  category: 'all-icons',
  name: 'house',
  ligature: 'house',
  renderer: { kind: 'inline-svg', value: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>' },
  sourceSvg: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>',
  copyFormats: []
};
const crossLibraryMatch: ConceptMatch = {
  key: 'arrow_forward',
  entries: [materialEntry, fontAwesomeEntry],
  isCrossCollection: true
};
const singleLibraryMatch: ConceptMatch = {
  key: 'home',
  entries: [{ ...materialEntry, id: 'material-filled:home', name: 'home', ligature: 'home', renderer: { kind: 'ligature', value: 'home' } }, svgEntry],
  isCrossCollection: false
};

describe('ConceptResultsComponent', () => {
  let fixture: ComponentFixture<ConceptResultsComponent>;
  let component: ConceptResultsComponent;
  const host = () => fixture.nativeElement as HTMLElement;
  const cards = () => Array.from(host().querySelectorAll<HTMLButtonElement>('.concept-card'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConceptResultsComponent],
      providers: [provideTranslateService({ lang: 'en' })]
    }).compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', locale);
    translate.use('en');
    fixture = TestBed.createComponent(ConceptResultsComponent);
    fixture.componentRef.setInput('matches', [crossLibraryMatch, singleLibraryMatch]);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders normalized names, one glyph and library abbreviation per entry, and cross-library labels', () => {
    expect(host().querySelector('.concept-name')?.textContent?.trim()).toBe('arrow_forward');
    expect(cards()[0].querySelectorAll('.glyph-entry').length).toBe(2);
    expect(cards()[0].querySelectorAll('app-icon-glyph .material-icons').length).toBe(1);
    expect(cards()[0].querySelectorAll('app-icon-glyph .fa').length).toBe(1);
    expect(cards()[1].querySelectorAll('app-icon-glyph svg').length).toBe(1);
    expect(Array.from(cards()[0].querySelectorAll('.library-abbreviation')).map(node => node.textContent?.trim()))
      .toEqual(['MF', 'FA4']);
    expect(cards()[0].querySelector('.name-match')?.textContent?.trim()).toBe('name match');
    expect(cards()[1].querySelector('.name-match')).toBeNull();
  });

  it('names each card by concept and libraries, adding the name-match label only for cross-collection groups', () => {
    expect(cards()[0].getAttribute('aria-label')).toBe('arrow_forward: Google Material Icons, Font Awesome 4.7 Icons, name match');
    expect(cards()[1].getAttribute('aria-label')).toBe('home: Google Material Icons, Lucide');
    expect(host().textContent).not.toMatch(/semantic/i);
  });

  it('uses real buttons that expose compare state and the selected card', () => {
    fixture.componentRef.setInput('selectedKey', 'home');
    fixture.componentRef.setInput('comparedKeys', ['arrow_forward']);
    fixture.detectChanges();
    expect(cards().every(card => card.tagName === 'BUTTON' && card.type === 'button')).toBeTrue();
    expect(cards()[0].getAttribute('aria-pressed')).toBe('true');
    expect(cards()[1].getAttribute('aria-pressed')).toBe('false');
    expect(cards()[1].getAttribute('aria-current')).toBe('true');
  });

  it('gives every configured collection ID a distinct, non-empty abbreviation', () => {
    const ids = iconsList.map(item => item.for);
    expect(ids.length).toBe(14);
    const abbreviations = ids.map(id => COLLECTION_ABBREVIATIONS[id]);
    expect(abbreviations.every(Boolean)).toBeTrue();
    expect(new Set(abbreviations).size).toBe(ids.length);
    expect(Object.keys(COLLECTION_ABBREVIATIONS).sort()).toEqual([...ids].sort());
  });

  it('renders each configured collection ID with its own abbreviation', () => {
    const entries = iconsList.map(item => ({ ...svgEntry, id: `${item.for}:house`, collectionId: item.for, collectionName: item.name }));
    fixture.componentRef.setInput('matches', [{ key: 'house', entries, isCrossCollection: true }]);
    fixture.detectChanges();
    expect(Array.from(host().querySelectorAll('.library-abbreviation')).map(node => node.textContent?.trim()))
      .toEqual(iconsList.map(item => COLLECTION_ABBREVIATIONS[item.for]));
  });

  it('moves focus between cards with arrow keys', () => {
    const [first, second] = cards();
    first.focus();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));

    expect(document.activeElement).toBe(second);
  });

  it('selects a card with Enter', () => {
    let selected: ConceptMatch | undefined;
    component.selection.subscribe(match => selected = match);
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    cards()[0].dispatchEvent(event);

    expect(event.defaultPrevented).toBeTrue();
    expect(selected).toBe(crossLibraryMatch);
  });

  it('toggles comparison with Space without selecting the card', () => {
    let compared: ConceptMatch | undefined;
    let selected: ConceptMatch | undefined;
    component.compareToggle.subscribe(match => compared = match);
    component.selection.subscribe(match => selected = match);
    const event = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    cards()[0].dispatchEvent(event);

    expect(event.defaultPrevented).toBeTrue();
    expect(compared).toBe(crossLibraryMatch);
    expect(selected).toBeUndefined();
  });
});
