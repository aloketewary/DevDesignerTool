import { SpotlightDirective } from '../../../shared/directives/spotlight.directive';
import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiSheetDialog } from '@taiga-ui/addon-mobile';
import {
  TuiButton, TuiDataList, TuiDropdown, TuiDropdownOpen, TuiOption
} from '@taiga-ui/core';
import { map } from 'rxjs';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { CollectionState, IconCatalogService } from '../../services/icon-catalog.service';
import { isCatchAllCategory, pickPopular } from '../../utils/icon-popular';
import { CatalogEntry, ConceptMatch, normalizeIconName, searchConcepts } from '../../utils/icon-matching';
import { ConceptResultsComponent } from '../concept-results/concept-results.component';
import { CopyFormatsComponent } from '../copy-formats/copy-formats.component';
import { IconDetailPanelComponent } from '../icon-detail-panel/icon-detail-panel.component';
import { IconGlyphComponent } from '../icon-glyph/icon-glyph.component';
import { RelatedIconsComponent } from '../related-icons/related-icons.component';
import { SampleContextsComponent } from '../sample-contexts/sample-contexts.component';

interface BrowseCategory {
  key: string;
  name: string;
  /** Translation key for groups the page adds itself, such as "Popular". Replaces `name` when set. */
  labelKey?: string;
  entries: CatalogEntry[];
}

/** Collections that can be browsed or selected. `unavailable` ones stay visible in the rail but never selectable. */
function isSelectable(collection: CollectionState): boolean {
  return collection.status === 'ready' || collection.status === 'error';
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icons',
  host: { class: 'page' },
  templateUrl: './icon.component.html',
  styleUrls: ['./icon.component.scss'],
  imports: [SpotlightDirective, PageHeaderComponent,
    TuiButton,
    TuiDropdown, TuiDropdownOpen, TuiDataList, TuiOption, TuiSheetDialog, TranslatePipe,
    CopyFormatsComponent, ConceptResultsComponent, IconDetailPanelComponent, IconGlyphComponent, NgTemplateOutlet,
    RelatedIconsComponent, SampleContextsComponent, SkeletonComponent, StateMessageComponent
  ]
})
export class IconComponent {
  private readonly catalogService = inject(IconCatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  /** `?q=` pre-fills the search and `?set=` picks the collection, so global search can link straight to an icon. */
  private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  readonly isSmallDevice = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959.98px)').pipe(map(state => state.matches)),
    { initialValue: false }
  );

  /** All catalog records. Only the service decides which of them may load, so the browser never fetches data itself. */
  readonly collections = this.catalogService.collections;
  readonly inventoryStatus = this.catalogService.inventoryStatus;

  /** Collection the user picked in this session; the `?set=` param applies until then. */
  private readonly chosenId = signal<string | null>(null);

  /**
   * The browsed collection. A requested ID that is unknown or unavailable (including via `?set=`) is ignored, and
   * the first ready collection is used instead, so data from a gated collection is never shown.
   */
  readonly selectedCollection = computed<CollectionState | null>(() => {
    const all = this.collections();
    const requested = this.chosenId() ?? this.queryParams().get('set');
    const match = all.find(collection => collection.id === requested);
    if (match && (isSelectable(match) || match.status === 'loading')) return match;
    return all.find(collection => collection.status === 'ready')
      ?? all.find(collection => collection.status === 'loading')
      ?? all.find(collection => collection.status === 'error')
      ?? null;
  });
  readonly selectedCatalogId = computed(() => this.selectedCollection()?.id ?? null);

  private readonly selectedEntryId = linkedSignal<string | null, string | null>({
    source: this.selectedCatalogId,
    computation: () => null
  });
  searchVal = linkedSignal(() => this.queryParams().get('q') ?? '');
  /** Collection picker dropdown on small screens. */
  readonly menuOpen = signal(false);
  /** Bottom sheet with the usage details on small screens. */
  readonly sheetOpen = signal(false);

  /** Every entry of every ready collection. Gated, loading and failed collections contribute nothing. */
  private readonly readyEntries = computed(() =>
    this.collections().filter(collection => collection.status === 'ready').flatMap(collection => collection.entries));
  /** True while the search term has content; it switches the results from category browse to concept matches. */
  readonly isSearching = computed(() => normalizeIconName(this.searchVal()) !== '');
  /** Name and ligature matches across all ready collections, grouped by normalized name. Empty in browse mode. */
  readonly conceptMatches = computed<ConceptMatch[]>(() =>
    this.isSearching() ? searchConcepts(this.readyEntries(), this.searchVal()) : []);
  /** True while no collection is ready yet but at least one is still loading, so an empty search is not final. */
  readonly searchPending = computed(() =>
    !this.readyEntries().length && this.collections().some(collection => collection.status === 'loading'));
  /**
   * Browse mode: the selected ready collection's entries grouped by source category. A "Popular" group of common
   * interface icons comes first when the collection has enough of them, and the catch-all "more icons" category last.
   */
  readonly categories = computed<BrowseCategory[]>(() => {
    const collection = this.selectedCollection();
    if (this.isSearching() || collection?.status !== 'ready') return [];
    const groups = new Map<string, BrowseCategory>();
    for (const entry of collection.entries) {
      const group = groups.get(entry.category) ?? { key: entry.category, name: entry.category.replace(/[_-]+/g, ' '), entries: [] };
      group.entries.push(entry);
      groups.set(entry.category, group);
    }
    const ordered = Array.from(groups.values());
    const topical = ordered.filter(group => !isCatchAllCategory(group.key));
    const catchAll = ordered.filter(group => isCatchAllCategory(group.key));
    const popular = pickPopular(collection.entries);
    const popularGroup: BrowseCategory[] = popular.length
      ? [{ key: 'popular', name: 'popular', labelKey: 'ICONS.BROWSE.POPULAR', entries: popular }]
      : [];
    return [...popularGroup, ...topical, ...catchAll];
  });
  /** Verified collections whose data request failed. Only these can be retried; unavailable ones cannot. */
  readonly failedCollections = computed(() => this.collections().filter(collection => collection.status === 'error'));
  /** Icons shown in the page header: matching entries across collections while searching, else the selected collection's. */
  readonly totalIcons = computed(() => {
    if (this.isSearching()) return this.conceptMatches().reduce((count, match) => count + match.entries.length, 0);
    const collection = this.selectedCollection();
    return collection?.status === 'ready' ? collection.entries.length : 0;
  });
  /** Values for the header count text: the number, and the collection it counts when browsing. */
  readonly countParams = computed(() => ({
    count: this.totalIcons().toLocaleString('en-US'),
    collection: this.selectedCollection()?.name ?? ''
  }));
  /** Translation key for the header count, singular or plural, worded for search or browse. */
  readonly countKey = computed(() => {
    const prefix = this.isSearching() ? 'ICONS.PAGE.MATCH_' : 'ICONS.PAGE.COUNT_';
    return prefix + (this.totalIcons() === 1 ? 'ONE' : 'OTHER');
  });
  /** Loading placeholders take the shape of what is loading: concept cards while searching, icon tiles while browsing. */
  readonly skeletonVariant = computed<'cards' | 'grid'>(() => this.isSearching() ? 'cards' : 'grid');
  readonly skeletonCount = computed(() => this.isSearching() ? 12 : 48);
  /** Concept card the user opened; a new search term clears it. */
  readonly selectedConceptKey = linkedSignal<string, string | null>({
    source: () => normalizeIconName(this.searchVal()),
    computation: () => null
  });
  /** Concept keys picked for comparison, capped at two. Kept across searches so different concepts can be compared. */
  readonly comparedKeys = signal<readonly string[]>([]);
  /** Two entry IDs picked for a side-by-side view, set by "compare" on a related icon. */
  private readonly compareIds = signal<readonly string[]>([]);
  /**
   * The two entries shown side by side, or an empty list. Entries picked from related icons win; otherwise the two
   * concepts compared from the results are resolved to one entry each, preferring the browsed collection.
   */
  readonly comparedEntries = computed<CatalogEntry[]>(() => {
    const pool = this.readyEntries();
    const ids = this.compareIds();
    if (ids.length === 2) {
      const pair = ids.map(id => pool.find(entry => entry.id === id));
      if (pair.every(entry => !!entry)) return pair as CatalogEntry[];
    }
    const keys = this.comparedKeys();
    if (keys.length === 2) {
      const preferred = this.selectedCatalogId();
      const pair = keys.map(key => {
        const matches = pool.filter(entry => normalizeIconName(entry.name) === key);
        return matches.find(entry => entry.collectionId === preferred) ?? matches[0];
      });
      if (pair.every(entry => !!entry)) return pair;
    }
    return [];
  });
  readonly isComparing = computed(() => this.comparedEntries().length === 2);
  /** What the detail column shows: the comparison when there is one, else the selected entry. */
  readonly detailEntries = computed<CatalogEntry[]>(() => {
    if (this.isComparing()) return this.comparedEntries();
    const selected = this.selectedEntry();
    return selected ? [selected] : [];
  });
  readonly selectedEntry = computed<CatalogEntry | null>(() => {
    const id = this.selectedEntryId();
    return (id && this.readyEntries().find(entry => entry.id === id)) || null;
  });
  /** Every ready entry, for finding the selected icon's same-name icons in the other collections. */
  protected readonly relatedPool = this.readyEntries;

  readonly sheetOptions = computed(() => ({ label: this.detailEntries().map(entry => entry.name).join(' vs ') }));

  /** Only a ready or failed collection can be chosen; loading and unavailable ones are not actionable. */
  canSelect(collection: CollectionState): boolean {
    return isSelectable(collection);
  }

  selectCatalogCollection(collection: CollectionState): void {
    if (!this.canSelect(collection)) return;
    this.chosenId.set(collection.id);
    this.sheetOpen.set(false);
    this.updateParams({ set: collection.id });
  }

  retryCollection(collection: CollectionState): void {
    if (collection.status === 'error') this.catalogService.retry(collection.id);
  }

  retryInventory(): void {
    this.catalogService.retryInventory();
  }

  /** Drops the `?q=` filter that global search applied. */
  clearSearch(): void {
    this.searchVal.set('');
    this.updateParams({ q: null });
  }

  /** Keeps the chosen collection and filter in the URL, so a refresh and global search both see them. */
  private updateParams(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  selectEntry(entry: CatalogEntry): void {
    this.clearComparison();
    const next = this.selectedEntry()?.id !== entry.id ? entry.id : null;
    this.selectedEntryId.set(next);
    if (next && this.isSmallDevice()) {
      this.sheetOpen.set(true);
    }
  }
  /** Shows an icon picked from the selected icon's relatives. It may belong to a collection other than the one being browsed. */
  pickRelated(entry: CatalogEntry): void {
    this.clearComparison();
    this.selectedEntryId.set(entry.id);
  }

  /** Shows the selected icon and a related one side by side. */
  compareWith(entry: CatalogEntry): void {
    const base = this.selectedEntry();
    if (!base || base.id === entry.id) return;
    this.comparedKeys.set([]);
    this.compareIds.set([base.id, entry.id]);
  }

  /** Leaves the side-by-side view, whichever way it was started. */
  clearComparison(): void {
    this.compareIds.set([]);
    this.comparedKeys.set([]);
  }

  /** Opens a concept card: marks it selected and shows one of its entries, preferring the selected collection's. */
  selectConcept(match: ConceptMatch): void {
    this.clearComparison();
    if (this.selectedConceptKey() === match.key) {
      this.selectedConceptKey.set(null);
      this.selectedEntryId.set(null);
      return;
    }
    const entry = match.entries.find(item => item.collectionId === this.selectedCatalogId()) ?? match.entries[0];
    this.selectedConceptKey.set(match.key);
    this.selectedEntryId.set(entry.id);
    if (this.isSmallDevice()) this.sheetOpen.set(true);
  }
  /** Adds or removes a concept from the comparison. A third concept is ignored until one is removed. */
  toggleCompare(match: ConceptMatch): void {
    this.comparedKeys.update(keys => {
      if (keys.includes(match.key)) return keys.filter(key => key !== match.key);
      return keys.length < 2 ? [...keys, match.key] : keys;
    });
  }
}
