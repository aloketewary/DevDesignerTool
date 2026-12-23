import { BreakpointObserver } from '@angular/cdk/layout';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of, Subject } from 'rxjs';
import iconsList from '../../../../assets/config/icons_list.json';
import locale from '../../../../assets/i18n/locale-en.json';
import { UiService } from '../../../shared/services/ui.service';
import { CatalogEntry } from '../../models/catalog';
import { IconData, IconsList } from '../../models/icon-data';
import { CollectionState, IconCatalogService, InventoryStatus } from '../../services/icon-catalog.service';
import { IconComponent } from './icon.component';

const SVG = '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';

function entry(collectionId: string, name: string, category = 'action', kind: CatalogEntry['renderer']['kind'] = 'inline-svg'): CatalogEntry {
  return {
    id: `${collectionId}:${name}`, collectionId, collectionName: collectionId, libraryName: collectionId, category, name,
    ligature: name, renderer: { kind, value: kind === 'inline-svg' ? SVG : name },
    ...(kind === 'inline-svg' ? { sourceSvg: SVG } : {}), copyFormats: []
  };
}

function state(partial: Partial<CollectionState> & Pick<CollectionState, 'id' | 'name'>): CollectionState {
  return {
    author: 'Author', license: 'MIT', svgAvailable: true, status: 'ready', provenanceStatus: 'verified', entries: [], ...partial
  };
}

const material = state({
  id: 'material-filled', name: 'Google Material Icons', author: 'Google', license: 'Apache-2.0',
  entries: [entry('material-filled', 'home'), entry('material-filled', 'search', 'navigation')]
});
const fa = state({
  id: 'fa', name: 'Font Awesome 4.7 Icons', author: 'Font Awesome', license: 'SIL-OFL-1.1',
  entries: [entry('fa', 'fa-camera', 'media', 'font-class')]
});
const mdi = state({
  id: 'mdi', name: 'Material Design Icons', author: 'Austin Andrews', license: 'Unverified', status: 'unavailable',
  provenanceStatus: 'unverified', reason: 'Source and notices are not verified.'
});

describe('IconComponent', () => {
  let fixture: ComponentFixture<IconComponent>;
  let component: IconComponent;
  let collections: ReturnType<typeof signal<CollectionState[]>>;
  let inventoryStatus: ReturnType<typeof signal<InventoryStatus>>;
  let catalog: { collections: typeof collections; inventoryStatus: typeof inventoryStatus; retry: jasmine.Spy; retryInventory: jasmine.Spy };
  let navigate: jasmine.Spy;
  const host = () => fixture.nativeElement as HTMLElement;
  const railButtons = () => Array.from(host().querySelectorAll<HTMLButtonElement>('.collection-choice'));

  async function create(options: { states?: CollectionState[]; params?: Record<string, string>; inventory?: InventoryStatus; small?: boolean } = {}) {
    collections = signal(options.states ?? [material, fa, mdi]);
    inventoryStatus = signal<InventoryStatus>(options.inventory ?? 'ready');
    catalog = { collections, inventoryStatus, retry: jasmine.createSpy('retry'), retryInventory: jasmine.createSpy('retryInventory') };
    navigate = jasmine.createSpy('navigate').and.resolveTo(true);
    const queryParamMap = convertToParamMap(options.params ?? {});
    await TestBed.configureTestingModule({
      imports: [IconComponent],
      providers: [
        provideTaiga(),
        provideTranslateService(),
        { provide: Router, useValue: { navigate } },
        { provide: ActivatedRoute, useValue: { queryParamMap: of(queryParamMap), snapshot: { queryParamMap } } },
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: options.small ?? false }) } },
        { provide: IconCatalogService, useValue: catalog }
      ]
    }).compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', locale);
    translate.use('en');
    fixture = TestBed.createComponent(IconComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders one button per entry of the first ready collection', async () => {
    await create();
    expect(host().querySelectorAll('button.icon-pack__icon').length).toBe(2);
    expect(component.selectedCatalogId()).toBe('material-filled');
  });

  it('shows the translated collection picker label on small screens', async () => {
    await create({ small: true });
    expect(component.isSmallDevice()).toBeTrue();
    const picker = host().querySelector<HTMLButtonElement>('.filter-row button');
    expect(picker).not.toBeNull();
    expect(picker?.textContent?.trim()).toBe('Choose icon collection');
    expect(picker?.getAttribute('aria-label')).toBe('Choose icon collection');
  });

  it('lists every catalog record with author, license, provenance, reason and ready entry count', async () => {
    const fourteen = Array.from({ length: 14 }, (_, index) => state({
      id: `c${index}`, name: `Collection ${index}`, status: 'unavailable', provenanceStatus: 'unverified', reason: `reason ${index}`
    }));
    await create({ states: [material, ...fourteen.slice(1)] });
    expect(railButtons().length).toBe(14);

    const filled = railButtons()[0].textContent ?? '';
    expect(filled).toContain('Google');
    expect(filled).toContain('Apache-2.0');
    expect(filled).toContain('Verified');
    expect(filled).toContain('Ready');
    expect(filled).toContain('2');

    const gated = railButtons()[1];
    expect(gated.textContent).toContain('Unverified');
    expect(gated.textContent).toContain('Unavailable');
    expect(gated.textContent).toContain('reason 1');
    expect(gated.textContent).not.toContain('Entries');
    expect(gated.disabled).toBeTrue();
  });

  it('does not select an unavailable collection from the rail', async () => {
    await create();
    const unavailable = railButtons().find(button => button.textContent?.includes('Material Design Icons'))!;
    unavailable.click();
    component.selectCatalogCollection(mdi);
    fixture.detectChanges();
    expect(component.selectedCatalogId()).toBe('material-filled');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('selects a ready collection, shows its entries and keeps the choice in the URL', async () => {
    await create();
    railButtons().find(button => button.textContent?.includes('Font Awesome'))!.click();
    fixture.detectChanges();
    expect(component.selectedCatalogId()).toBe('fa');
    expect(host().querySelectorAll('button.icon-pack__icon').length).toBe(1);
    expect(host().querySelector('button.icon-pack__icon i.fa')?.classList).toContain('fa-camera');
    expect(navigate.calls.mostRecent().args[1].queryParams).toEqual({ set: 'fa' });
  });

  it('honors ?set= for a ready collection', async () => {
    await create({ params: { set: 'fa' } });
    expect(component.selectedCatalogId()).toBe('fa');
  });

  it('ignores ?set= for an unavailable or unknown collection and never shows its data', async () => {
    await create({ params: { set: 'mdi' } });
    expect(component.selectedCatalogId()).toBe('material-filled');
    await TestBed.resetTestingModule();
    await create({ params: { set: 'not-a-collection' } });
    expect(component.selectedCatalogId()).toBe('material-filled');
  });

  it('shows the empty-selection message when no collection is available', async () => {
    await create({ states: [mdi] });
    expect(component.selectedCatalogId()).toBeNull();
    expect(host().querySelectorAll('button.icon-pack__icon').length).toBe(0);
    expect(host().textContent).toContain('No collection is available');
  });

  it('shows a loading skeleton while the selected collection loads', async () => {
    await create({ states: [state({ id: 'lucide', name: 'Lucide', status: 'loading' }), mdi] });
    expect(host().querySelector('app-skeleton')).not.toBeNull();
  });

  it('shows a collection error with retry that reloads only that collection', async () => {
    const broken = state({ id: 'lucide', name: 'Lucide', status: 'error', reason: 'The icon data could not be loaded.' });
    await create({ states: [material, broken] });
    const retryInRail = host().querySelector<HTMLButtonElement>('.collection-retry')!;
    expect(retryInRail.getAttribute('aria-label')).toBe('Retry Lucide');
    expect(host().querySelectorAll('.collection-retry').length).toBe(1);
    retryInRail.click();
    expect(catalog.retry).toHaveBeenCalledOnceWith('lucide');

    railButtons().find(button => button.textContent?.includes('Lucide'))!.click();
    fixture.detectChanges();
    expect(host().textContent).toContain('Could not load this collection');
    host().querySelector<HTMLButtonElement>('app-state-message button')!.click();
    expect(catalog.retry).toHaveBeenCalledTimes(2);
  });

  it('never offers retry for an unavailable collection', async () => {
    await create();
    expect(host().querySelector('.collection-retry')).toBeNull();
    component.retryCollection(mdi);
    expect(catalog.retry).not.toHaveBeenCalled();
  });

  it('shows an error state with retry when the inventory fails to load', async () => {
    await create({ inventory: 'error' });
    expect(host().textContent).toContain('Could not load icons');
    host().querySelector<HTMLButtonElement>('app-state-message button')!.click();
    expect(catalog.retryInventory).toHaveBeenCalled();
  });

  it('browses the selected collection grouped by category while the search is empty', async () => {
    await create();
    const blocks = Array.from(host().querySelectorAll('section.cat-block'));
    expect(blocks.map(block => block.getAttribute('aria-label'))).toEqual(['action', 'navigation']);
    expect(blocks[0].querySelectorAll('button.icon-pack__icon app-icon-glyph').length).toBe(1);
    expect(host().querySelector('app-concept-results')).toBeNull();
    railButtons().find(button => button.textContent?.includes('Font Awesome'))!.click();
    fixture.detectChanges();
    expect(Array.from(host().querySelectorAll('section.cat-block')).map(block => block.getAttribute('aria-label'))).toEqual(['media']);
  });
  it('treats a term that normalizes to nothing as no search', async () => {
    await create();
    component.searchVal.set(' _- ');
    fixture.detectChanges();
    expect(host().querySelector('app-concept-results')).toBeNull();
    expect(host().querySelectorAll('section.cat-block').length).toBe(2);
  });
  it('searches name matches across all ready collections and leaves out unavailable ones', async () => {
    const lucideHome = entry('lucide', 'home');
    const hiddenHome = entry('mdi', 'home');
    const lucide = state({ id: 'lucide', name: 'Lucide', entries: [lucideHome, entry('lucide', 'house')] });
    const gated = { ...mdi, entries: [hiddenHome] };
    await create({ states: [material, fa, lucide, gated] });
    component.searchVal.set('home');
    fixture.detectChanges();
    expect(host().querySelector('section.cat-block')).toBeNull();
    const cards = host().querySelectorAll('button.concept-card');
    expect(cards.length).toBe(1);
    expect(cards[0].getAttribute('aria-label')).toContain('material-filled');
    expect(cards[0].getAttribute('aria-label')).toContain('lucide');
    expect(cards[0].getAttribute('aria-label')).not.toContain('mdi');
    expect(cards[0].querySelectorAll('app-icon-glyph').length).toBe(2);
    expect(host().querySelector('.page-meta')?.textContent).toContain('2 icons match your search');
  });
  it('matches by ligature and returns to category browse when the search is cleared', async () => {
    await create();
    component.searchVal.set('fa_camera');
    fixture.detectChanges();
    expect(host().querySelectorAll('button.concept-card').length).toBe(1);
    component.searchVal.set('');
    fixture.detectChanges();
    expect(host().querySelector('app-concept-results')).toBeNull();
    expect(host().querySelectorAll('section.cat-block').length).toBe(2);
  });
  it('updates search results without asking the catalog to reload', async () => {
    await create();
    component.searchVal.set('hom');
    fixture.detectChanges();
    component.searchVal.set('sea');
    fixture.detectChanges();
    expect(host().querySelectorAll('button.concept-card').length).toBe(1);
    expect(catalog.retry).not.toHaveBeenCalled();
    expect(catalog.retryInventory).not.toHaveBeenCalled();
  });
  it('shows an empty state with a clear control when nothing matches', async () => {
    await create();
    component.searchVal.set('zzz');
    fixture.detectChanges();
    expect(host().textContent).toContain('No icons match your search');
    host().querySelector<HTMLButtonElement>('app-state-message button')!.click();
    fixture.detectChanges();
    expect(component.searchVal()).toBe('');
    expect(host().querySelectorAll('section.cat-block').length).toBe(2);
  });
  it('selects a concept into the details area and toggles it off when selected again', async () => {
    await create();
    component.searchVal.set('home');
    fixture.detectChanges();
    const match = component.conceptMatches()[0];
    host().querySelector<HTMLButtonElement>('button.concept-card')!.click();
    fixture.detectChanges();
    expect(component.selectedConceptKey()).toBe('home');
    expect(component.selectedEntry()?.id).toBe(match.entries[0].id);
    expect(host().querySelector('.details-title')?.textContent).toContain('home');
    component.selectConcept(match);
    fixture.detectChanges();
    expect(component.selectedConceptKey()).toBeNull();
    expect(component.selectedEntry()).toBeNull();
  });
  it('clears the selected concept when the search term changes', async () => {
    await create();
    component.searchVal.set('home');
    component.selectConcept(component.conceptMatches()[0]);
    component.searchVal.set('search');
    fixture.detectChanges();
    expect(component.selectedConceptKey()).toBeNull();
  });
  it('keeps at most two concepts in the comparison and lets one be removed', async () => {
    await create();
    component.searchVal.set('o');
    fixture.detectChanges();
    const [home, search, camera] = ['home', 'search', 'fa_camera'].map(key => ({ key, entries: [], isCrossCollection: false }));
    component.toggleCompare(home);
    component.toggleCompare(search);
    component.toggleCompare(camera);
    expect(component.comparedKeys()).toEqual(['home', 'search']);
    component.toggleCompare(home);
    component.toggleCompare(camera);
    expect(component.comparedKeys()).toEqual(['search', 'fa_camera']);
  });
  it('shows a skeleton instead of an empty state while collections are still loading during a search', async () => {
    await create({ states: [state({ id: 'lucide', name: 'Lucide', status: 'loading' }), mdi] });
    component.searchVal.set('home');
    fixture.detectChanges();
    expect(host().querySelector('app-skeleton')).not.toBeNull();
    expect(host().textContent).not.toContain('No icons match your search');
  });
  it('uses a tile-shaped skeleton while browsing and a card-shaped skeleton while searching', async () => {
    await create({ states: [state({ id: 'lucide', name: 'Lucide', status: 'loading' }), mdi] });
    const skeleton = () => host().querySelector('app-skeleton')!;
    expect(skeleton().classList).toContain('skeleton-grid');
    expect(skeleton().querySelectorAll('.bone').length).toBe(48);
    expect(skeleton().getAttribute('aria-label')).toBe('Loading icons');
    component.searchVal.set('home');
    fixture.detectChanges();
    expect(skeleton().classList).toContain('skeleton-cards');
    expect(skeleton().querySelectorAll('.bone').length).toBe(12);
  });

  it('shows a result-shaped skeleton while the inventory loads', async () => {
    await create({ inventory: 'loading', states: [] });
    expect(host().querySelector('app-skeleton.skeleton-grid')).not.toBeNull();
    expect(host().querySelector('app-state-message')).toBeNull();
  });

  it('uses singular and plural wording for the result count', async () => {
    await create({ states: [state({ id: 'lucide', name: 'Lucide', entries: [entry('lucide', 'home')] })] });
    expect(host().querySelector('.page-meta')?.textContent?.trim()).toBe('1 icon in Lucide');
    component.searchVal.set('home');
    fixture.detectChanges();
    expect(host().querySelector('.page-meta')?.textContent?.trim()).toBe('1 icon matches your search');
  });

  it('shows an empty state for a ready collection without entries', async () => {
    await create({ states: [state({ id: 'lucide', name: 'Lucide', entries: [] })] });
    expect(host().textContent).toContain('No icons in this collection');
    expect(host().querySelector('app-state-message button')).toBeNull();
  });

  it('shows the translated load error, not the service text, for a failed collection', async () => {
    const broken = state({ id: 'lucide', name: 'Lucide', status: 'error', reason: 'raw service reason' });
    await create({ states: [broken] });
    expect(railButtons()[0].textContent).toContain('The icon data could not be loaded.');
    expect(railButtons()[0].textContent).not.toContain('raw service reason');
    expect(host().querySelector('app-state-message')?.textContent).toContain('The icon data failed to load. Try again.');
  });

  it('warns that search results are incomplete and retries only the failed collection', async () => {
    const brokenA = state({ id: 'lucide', name: 'Lucide', status: 'error' });
    const brokenB = state({ id: 'tabler', name: 'Tabler', status: 'error' });
    await create({ states: [material, brokenA, brokenB, mdi] });
    expect(host().querySelector('.partial-notice')).toBeNull();
    component.searchVal.set('zzz');
    fixture.detectChanges();
    const notice = host().querySelector('.partial-notice')!;
    expect(notice.getAttribute('role')).toBe('alert');
    expect(notice.textContent).toContain('results may be incomplete');
    const buttons = Array.from(notice.querySelectorAll<HTMLButtonElement>('button'));
    expect(buttons.map(button => button.textContent?.trim())).toEqual(['Retry Lucide', 'Retry Tabler']);
    buttons[1].click();
    expect(catalog.retry).toHaveBeenCalledOnceWith('tabler');
    expect(host().textContent).toContain('No icons match your search');
  });

  it('shows unavailable reasons without any retry or error state', async () => {
    await create({ states: [mdi] });
    expect(railButtons()[0].textContent).toContain('Source and notices are not verified.');
    expect(host().querySelector('.collection-retry')).toBeNull();
    expect(host().querySelector('app-state-message[role="alert"]')).toBeNull();
    expect(Array.from(host().querySelectorAll('button')).some(button => /retry/i.test(button.textContent ?? ''))).toBeFalse();
    component.searchVal.set('home');
    fixture.detectChanges();
    expect(host().querySelector('.partial-notice')).toBeNull();
    expect(Array.from(host().querySelectorAll('button')).some(button => /retry/i.test(button.textContent ?? ''))).toBeFalse();
  });

  it('renders every state from translation keys that exist', async () => {
    await create({ states: [material, state({ id: 'lucide', name: 'Lucide', status: 'error' }), mdi] });
    component.searchVal.set('zzz');
    fixture.detectChanges();
    expect(host().textContent).not.toMatch(/\bICONS\./);
    expect(host().querySelector('.filter-row button')?.getAttribute('aria-label')).toBe('Clear search: zzz');
    expect(host().querySelector('.filter-row button')?.textContent).toContain('Search: “zzz”');
  });

  it('has no search field of its own, and shows the active filter as a removable chip', async () => {
    await create();
    expect(host().querySelector('input[type="search"]')).toBeNull();
    expect(host().querySelector('.filter-row')).toBeNull();
    component.searchVal.set('home');
    fixture.detectChanges();
    const chip = host().querySelector<HTMLButtonElement>('.filter-row button')!;
    expect(chip.textContent).toContain('home');
    chip.click();
    fixture.detectChanges();
    expect(component.searchVal()).toBe('');
    expect(host().querySelector('.filter-row')).toBeNull();
  });

  it('lists a Popular group first and the catch-all category last when the collection has enough common icons', async () => {
    const common = ['home', 'search', 'settings', 'user', 'menu', 'close', 'add', 'check'];
    const rich = state({
      id: 'rich', name: 'Rich',
      entries: [entry('rich', 'zzz-one', 'more_icons'), ...common.map(name => entry('rich', name, 'action')), entry('rich', 'zzz-two', 'maps')]
    });
    await create({ states: [rich] });
    const titles = Array.from(host().querySelectorAll('.cat-title'), node => node.textContent?.trim());
    expect(titles).toEqual(['Popular', 'action', 'maps', 'more icons']);
    expect(host().querySelectorAll('.cat-block')[0].querySelectorAll('.icon-pack__icon').length).toBe(8);
  });

  it('puts no Popular group in a collection with few common icons', async () => {
    await create();
    expect(Array.from(host().querySelectorAll('.cat-title'), node => node.textContent?.trim())).not.toContain('Popular');
  });

  it('names each tile and shows the collection author only on the selected rail item', async () => {
    await create();
    expect(host().querySelector('.icon-pack__icon .tile-name')?.textContent).toBe('home');
    expect(railButtons()[0].textContent).toContain('Author: Google');
    expect(railButtons()[1].textContent).not.toContain('Author');
  });

  it('shows the same icon from other collections for the selected icon, and switches to one picked from them', async () => {
    const outlined = state({ id: 'material-outlined', name: 'Material Outlined', entries: [entry('material-outlined', 'home')] });
    const lucide = state({ id: 'lucide', name: 'Lucide', entries: [entry('lucide', 'house'), entry('lucide', 'home-2')] });
    await create({ states: [material, outlined, lucide] });
    component.selectEntry(material.entries[0]);
    fixture.detectChanges();
    const names = () => Array.from(host().querySelectorAll('app-related-icons .row .name'), node => node.textContent);
    expect(names()).toEqual(['home', 'home-2']);
    expect(host().querySelector('app-sample-contexts')).not.toBeNull();
    (host().querySelector('app-related-icons .row') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.selectedEntry()?.id).toBe('material-outlined:home');
    expect(host().querySelector('.details-title')?.textContent?.trim()).toBe('home');
    expect(names()).toContain('home');
  });

  it('shows the selected icon and a related one side by side with their copy formats and previews, and closes the comparison', async () => {
    const outlined = state({ id: 'material-outlined', name: 'Material Outlined', entries: [entry('material-outlined', 'home')] });
    await create({ states: [material, outlined] });
    component.selectEntry(material.entries[0]);
    fixture.detectChanges();
    (host().querySelector('app-related-icons button.compare') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.isComparing()).toBeTrue();
    expect(host().querySelector('.details-col')?.classList).toContain('comparing');
    expect(host().querySelectorAll('app-icon-detail-panel .entry-column').length).toBe(2);
    expect(host().querySelectorAll('app-sample-contexts').length).toBe(2);
    expect(host().querySelectorAll('app-copy-formats').length).toBe(2);
    expect(host().querySelector('app-related-icons')).toBeNull();
    expect(host().querySelector('.details-title')?.textContent?.trim()).toBe('home vs home');
    (host().querySelector('.details-head button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.isComparing()).toBeFalse();
    expect(host().querySelectorAll('app-icon-detail-panel .entry-column').length).toBe(1);
  });

  it('compares the two concepts picked with the compare toggle, preferring the browsed collection', async () => {
    const lucide = state({ id: 'lucide', name: 'Lucide', entries: [entry('lucide', 'home'), entry('lucide', 'camera')] });
    await create({ states: [material, lucide] });
    component.searchVal.set('o');
    fixture.detectChanges();
    const key = (name: string) => ({ key: name, entries: [], isCrossCollection: false });
    component.toggleCompare(key('home'));
    expect(component.isComparing()).toBeFalse();
    component.toggleCompare(key('camera'));
    fixture.detectChanges();
    expect(component.comparedEntries().map(item => item.id)).toEqual(['material-filled:home', 'lucide:camera']);
    expect(host().querySelectorAll('app-icon-detail-panel .entry-column').length).toBe(2);
  });

  it('leaves the comparison when another icon is selected', async () => {
    const outlined = state({ id: 'material-outlined', name: 'Material Outlined', entries: [entry('material-outlined', 'home')] });
    await create({ states: [material, outlined] });
    component.selectEntry(material.entries[0]);
    component.compareWith(outlined.entries[0]);
    expect(component.isComparing()).toBeTrue();
    component.selectEntry(material.entries[1]);
    expect(component.isComparing()).toBeFalse();
    expect(component.selectedEntry()?.id).toBe('material-filled:search');
  });

  it('ignores a comparison with the icon that is already selected, and with nothing selected', async () => {
    await create();
    component.compareWith(material.entries[0]);
    expect(component.isComparing()).toBeFalse();
    component.selectEntry(material.entries[0]);
    component.compareWith(material.entries[0]);
    expect(component.isComparing()).toBeFalse();
  });

  it('shows a details panel for the selected entry, clears it when selected again, and resets on collection change', async () => {
    await create();
    const home = material.entries[0];
    component.selectEntry(home);
    fixture.detectChanges();
    expect(host().querySelector('.details-title')?.textContent).toContain('home');
    component.selectEntry(home);
    fixture.detectChanges();
    expect(host().querySelector('.details-title')).toBeNull();

    component.selectEntry(home);
    component.selectCatalogCollection(fa);
    fixture.detectChanges();
    expect(component.selectedEntry()).toBeNull();
  });

  it('draws inline-svg entries from the markup and font-class entries as font icons', async () => {
    await create();
    expect(host().querySelector('button.icon-pack__icon app-icon-glyph .glyph-svg svg')).not.toBeNull();
    expect(host().querySelector('button.icon-pack__icon .material-icons')).toBeNull();
  });

  it('drops the ?q= filter from the URL when the empty-state clear control is used', async () => {
    await create();
    component.searchVal.set('zzz');
    fixture.detectChanges();
    host().querySelector<HTMLButtonElement>('app-state-message button')!.click();
    expect(navigate.calls.mostRecent().args[1].queryParams).toEqual({ q: null });
  });

  describe('with the real IconCatalogService', () => {
    const urlOf = (id: string) => (iconsList as IconsList[]).find(item => item.for === id)!.data;
    let requests: Map<string, Subject<IconData[]>[]>;
    let getIconsData: jasmine.Spy;

    const svgData = (name: string): IconData[] => [{
      name: 'all', key: 'all',
      icons: [{ codepoint: '', group_id: 'all', id: name, ligature: name, name, keywords: [], svg: SVG }]
    }];
    const faData = (ligature: string): IconData[] => [{
      name: 'web', key: 'web',
      icons: [{ codepoint: 'f000', group_id: 'web', id: ligature, ligature, name: ligature, keywords: [] }]
    }];
    const requestCount = (id: string) => requests.get(urlOf(id))?.length ?? 0;
    async function settle() {
      for (let i = 0; i < 3; i++) {
        await Promise.resolve();
        TestBed.tick();
        fixture.detectChanges();
      }
    }

    beforeEach(async () => {
      requests = new Map();
      getIconsData = jasmine.createSpy('getIconsData').and.callFake((url: string) => {
        const request = new Subject<IconData[]>();
        requests.set(url, [...(requests.get(url) ?? []), request]);
        return request.asObservable();
      });
      const queryParamMap = convertToParamMap({});
      await TestBed.configureTestingModule({
        imports: [IconComponent],
        providers: [
          provideTaiga(),
          provideTranslateService(),
          { provide: Router, useValue: { navigate: jasmine.createSpy('navigate').and.resolveTo(true) } },
          { provide: ActivatedRoute, useValue: { queryParamMap: of(queryParamMap), snapshot: { queryParamMap } } },
          { provide: BreakpointObserver, useValue: { observe: () => of({ matches: false }) } },
          { provide: UiService, useValue: { getIconsList: () => of(iconsList as IconsList[]), getIconsData } }
        ]
      }).compileComponents();
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('en', locale);
      translate.use('en');
      fixture = TestBed.createComponent(IconComponent);
      component = fixture.componentInstance;
      await settle();
    });

    it('issues no new data requests while the search term changes', async () => {
      requests.get(urlOf('fa'))![0].next(faData('fa-camera'));
      requests.get(urlOf('lucide'))![0].next(svgData('house'));
      await settle();
      const total = getIconsData.calls.count();
      const perCollection = Array.from(requests.entries()).map(([url, list]) => [url, list.length]);

      for (const term of ['h', 'ho', 'hou', 'house', 'zzz', 'cam', '']) {
        component.searchVal.set(term);
        await settle();
        if (term === 'house') expect(host().querySelectorAll('button.concept-card').length).toBe(1);
        if (term === 'zzz') expect(host().textContent).toContain('No icons match your search');
      }
      expect(getIconsData.calls.count()).toBe(total);
      expect(Array.from(requests.entries()).map(([url, list]) => [url, list.length])).toEqual(perCollection);
    });

    it('retries only the failed collection from the rail and from the error state', async () => {
      requests.get(urlOf('fa'))![0].next(faData('fa-camera'));
      requests.get(urlOf('lucide'))![0].error(new Error('offline'));
      await settle();
      const total = getIconsData.calls.count();
      expect(requestCount('lucide')).toBe(1);

      host().querySelector<HTMLButtonElement>('.collection-retry')!.click();
      await settle();
      expect(requestCount('lucide')).toBe(2);
      expect(requestCount('fa')).toBe(1);
      expect(getIconsData.calls.count()).toBe(total + 1);

      requests.get(urlOf('lucide'))![1].error(new Error('still offline'));
      await settle();
      railButtons().find(button => button.textContent?.includes('Lucide'))!.click();
      await settle();
      host().querySelector<HTMLButtonElement>('app-state-message button')!.click();
      await settle();
      expect(requestCount('lucide')).toBe(3);
      expect(requestCount('fa')).toBe(1);
      expect(getIconsData.calls.count()).toBe(total + 2);
    });
  });
});
