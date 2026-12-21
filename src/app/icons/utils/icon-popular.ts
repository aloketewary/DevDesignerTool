import { CatalogEntry } from '../models/catalog';
import { normalizeIconName } from './icon-matching';

/** Icons most interfaces need, in the order they are shown. Names are normalized like `normalizeIconName`. */
const POPULAR_NAMES: readonly string[] = [
  'home', 'search', 'settings', 'user', 'person', 'menu', 'close', 'add', 'plus', 'check', 'edit', 'pencil',
  'delete', 'trash', 'star', 'heart', 'mail', 'email', 'bell', 'notifications', 'calendar', 'lock', 'camera',
  'download', 'upload', 'share', 'link', 'info', 'warning', 'arrow_back', 'arrow_forward', 'arrow_left',
  'arrow_right', 'chevron_right', 'chevron_left', 'folder', 'file', 'image', 'play', 'pause', 'cloud', 'code',
  'copy', 'filter', 'refresh', 'sun', 'moon'
];

/** Fewest matches a collection needs before a "Popular" group is worth showing. */
export const MIN_POPULAR = 8;

/**
 * Picks the common interface icons a collection has, in `POPULAR_NAMES` order, one entry per name. Returns nothing when
 * the collection has fewer than `MIN_POPULAR`, so a small or unusual set is not shown as a thin "Popular" group.
 */
export function pickPopular(entries: readonly CatalogEntry[]): CatalogEntry[] {
  const byName = new Map<string, CatalogEntry>();
  for (const entry of entries) {
    const key = normalizeIconName(entry.name);
    if (!byName.has(key)) {
      byName.set(key, entry);
    }
  }
  const picked = POPULAR_NAMES.map(name => byName.get(name)).filter((entry): entry is CatalogEntry => !!entry);
  return picked.length >= MIN_POPULAR ? picked : [];
}

/** True for the catch-all category that Material uses for icons without a topic. It sorts last. */
export function isCatchAllCategory(key: string): boolean {
  return /^more[-_ ]?icons?$/i.test(key.trim());
}
