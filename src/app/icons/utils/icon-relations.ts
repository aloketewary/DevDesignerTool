import { CatalogEntry } from '../models/catalog';
import { normalizeIconName } from './icon-matching';

/** Words that describe how an icon is drawn or packaged, not what it shows. `brand-amazon` and `amazon` are the same name once they are dropped. */
const STYLE_TOKENS: ReadonlySet<string> = new Set([
  'outline', 'outlined', 'filled', 'fill', 'solid', 'regular', 'round', 'rounded', 'sharp', 'thin', 'light', 'bold',
  'duotone', 'line', 'o', 'alt', 'brand', 'brands', 'logo', 'logos', 'icon', 'icons'
]);

/** Related names are capped per collection so a generic word such as "arrow" cannot flood the list. */
export const MAX_RELATED_PER_COLLECTION = 2;
/** Most related entries shown overall. */
export const MAX_RELATED = 8;

export interface RelatedIcons {
  /** Entries from other collections whose name matches once style words are ignored. */
  same: CatalogEntry[];
  /** Entries from other collections whose name adds or drops words, closest first. */
  related: CatalogEntry[];
}

/** Words of a name in lower case, for example `cc_amazon_pay` gives `['cc', 'amazon', 'pay']`. */
export function nameTokens(name: string): string[] {
  return normalizeIconName(name).split('_').filter(Boolean);
}

/** The words that identify an icon: its name without style words. A name made only of style words keeps them. */
export function coreTokens(name: string): string[] {
  const tokens = nameTokens(name);
  const core = tokens.filter(token => !STYLE_TOKENS.has(token));
  return core.length ? core : tokens;
}

function isSubset(small: readonly string[], large: readonly string[]): boolean {
  return small.every(token => large.includes(token));
}

/**
 * Finds the same icon, and icons with a close name, in the other collections. Matching is by name only, so the
 * result says "same name", never "same meaning". Entries of the selected icon's own collection are left out because
 * the browser already shows them. `same` keeps the input order of `entries`; `related` lists the closest names first.
 */
export function findRelatedIcons(selected: CatalogEntry, entries: readonly CatalogEntry[]): RelatedIcons {
  const core = coreTokens(selected.name);
  const coreKey = core.join('_');
  const same: CatalogEntry[] = [];
  const related: { entry: CatalogEntry; distance: number; order: number }[] = [];
  entries.forEach((entry, order) => {
    if (entry.collectionId === selected.collectionId) {
      return;
    }
    const other = coreTokens(entry.name);
    if (other.join('_') === coreKey) {
      same.push(entry);
      return;
    }
    if (isSubset(core, other) || isSubset(other, core)) {
      related.push({ entry, distance: Math.abs(other.length - core.length), order });
    }
  });
  related.sort((a, b) => a.distance - b.distance || a.order - b.order);
  const perCollection = new Map<string, number>();
  const limited: CatalogEntry[] = [];
  for (const { entry } of related) {
    const count = perCollection.get(entry.collectionId) ?? 0;
    if (count < MAX_RELATED_PER_COLLECTION && limited.length < MAX_RELATED) {
      perCollection.set(entry.collectionId, count + 1);
      limited.push(entry);
    }
  }
  return { same, related: limited };
}
