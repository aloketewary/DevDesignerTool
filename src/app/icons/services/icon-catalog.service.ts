import { computed, effect, inject, Injectable, Injector, signal, Signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import iconSources from '../../../assets/config/icon_sources.json';
import { UiService } from '../../shared/services/ui.service';
import { CollectionProvenance } from '../models/collection-provenance';
import { CatalogEntry, CollectionDefinition, CollectionStatus, ProvenanceStatus } from '../models/catalog';
import { IconData, IconsList } from '../models/icon-data';
import { getCollectionAdapter } from '../utils/icon-adapters';
import {
  collectionUnavailableReason,
  exposedCollectionEntries,
  isBundlingPermitted,
  isCollectionLoadEligible
} from '../utils/icon-eligibility';

export type { CollectionStatus } from '../models/catalog';

export interface CollectionState {
  id: string;
  name: string;
  /** Whether the verified provenance record allows SVG export for this collection. */
  svgAvailable: boolean;
  author: string;
  license: string;
  status: CollectionStatus;
  entries: CatalogEntry[];
  provenanceStatus: ProvenanceStatus;
  /** Why the collection is `unavailable` or `error`. Only `error` collections can be retried. */
  reason?: string;
}

export type InventoryStatus = 'loading' | 'ready' | 'error';

interface InventoryItem {
  definition: CollectionDefinition;
  provenance: CollectionProvenance | undefined;
  bundlingPermitted: boolean;
  eligible: boolean;
  /** Set when the collection is not load-eligible. */
  gateReason: string | undefined;
}

interface CollectionResource {
  refresh: () => void;
  state: Signal<CollectionState>;
}

const PROVENANCE = iconSources as readonly CollectionProvenance[];

/**
 * Catalog of every `icons_list.json` collection, joined to `icon_sources.json` by exact collection ID.
 * Only load-eligible collections (verified provenance, bundling permitted, configured data path) get a
 * resource and a request; all others stay represented as `unavailable` with a reason.
 */
@Injectable({ providedIn: 'root' })
export class IconCatalogService {
  private readonly uiService = inject(UiService);
  private readonly injector = inject(Injector);
  private readonly definitionResource = rxResource({ stream: () => this.uiService.getIconsList() });
  private readonly resources = signal<ReadonlyMap<string, CollectionResource>>(new Map());

  readonly inventoryStatus = computed<InventoryStatus>(() => {
    if (this.definitionResource.hasValue()) return 'ready';
    return this.definitionResource.status() === 'error' ? 'error' : 'loading';
  });

  private readonly inventory = computed<InventoryItem[]>(() => {
    if (!this.definitionResource.hasValue()) return [];
    const seen = new Set<string>();
    const items: InventoryItem[] = [];
    for (const listed of this.definitionResource.value()) {
      const definition = toDefinition(listed);
      if (seen.has(definition.id)) continue;
      seen.add(definition.id);
      const provenance = PROVENANCE.find(record => record.collectionId === definition.id);
      const bundlingPermitted = isBundlingPermitted(provenance);
      items.push({
        definition,
        provenance,
        bundlingPermitted,
        eligible: isCollectionLoadEligible(provenance, definition, bundlingPermitted),
        gateReason: collectionUnavailableReason(provenance, definition)
      });
    }
    return items;
  });

  readonly collections = computed<CollectionState[]>(() => this.inventory().map(item => {
    if (!item.eligible) return baseState(item, 'unavailable', [], item.gateReason);
    return this.resources().get(item.definition.id)?.state() ?? baseState(item, 'loading', []);
  }));

  readonly entries = computed(() => this.collections()
    .filter(collection => collection.status === 'ready')
    .flatMap(collection => collection.entries));

  constructor() {
    effect(() => {
      const items = this.inventory();
      untracked(() => this.ensureResources(items));
    });
  }

  /** Reloads one collection, only when its data request failed. Unavailable collections have nothing to retry. */
  retry(collectionId: string): void {
    const resource = this.resources().get(collectionId);
    if (resource?.state().status === 'error') resource.refresh();
  }

  /** Reloads `icons_list.json` after it failed to load. */
  retryInventory(): void {
    if (this.inventoryStatus() === 'error') this.definitionResource.reload();
  }

  private ensureResources(items: readonly InventoryItem[]): void {
    const current = this.resources();
    const created = items.filter(item => item.eligible && !current.has(item.definition.id));
    if (created.length === 0) return;
    const next = new Map(current);
    for (const item of created) next.set(item.definition.id, this.createResource(item));
    this.resources.set(next);
  }

  private createResource(item: InventoryItem): CollectionResource {
    const resource = rxResource<IconData[], string>({
      params: () => item.definition.data,
      stream: ({ params }) => this.uiService.getIconsData(params),
      injector: this.injector
    });

    const state = computed<CollectionState>(() => {
      if (!resource.hasValue()) {
        return resource.status() === 'error'
          ? baseState(item, 'error', [], 'The icon data could not be loaded.')
          : baseState(item, 'loading', []);
      }
      const adapter = getCollectionAdapter(item.definition);
      if (!adapter) {
        return baseState(item, 'unavailable', [],
          `No source adapter supports the "${item.definition.format}" format for this collection.`);
      }
      try {
        const result = adapter.parse(item.definition, { categories: resource.value() },
          { svgExportAllowed: item.provenance?.svgExportAllowed === true });
        if ('error' in result) return baseState(item, 'unavailable', [], result.error.message);
        const entries = exposedCollectionEntries(item.provenance, item.definition, item.bundlingPermitted, result);
        return baseState(item, 'ready', entries);
      } catch {
        return baseState(item, 'unavailable', [], 'The icon data could not be read.');
      }
    });

    return { refresh: () => resource.reload(), state };
  }
}

function toDefinition(listed: IconsList): CollectionDefinition {
  return { id: listed.for, name: listed.name, author: listed.author, format: listed.format, data: listed.data };
}

function baseState(
  item: InventoryItem,
  status: CollectionStatus,
  entries: CatalogEntry[],
  reason?: string
): CollectionState {
  return {
    id: item.definition.id,
    name: item.definition.name,
    author: item.definition.author,
    license: item.provenance?.license ?? 'Unverified',
    svgAvailable: item.eligible && item.provenance?.svgExportAllowed === true,
    provenanceStatus: item.provenance?.status ?? 'unverified',
    status,
    entries,
    ...(reason ? { reason } : {})
  };
}
