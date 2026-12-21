/** Lowercases and turns `_`, `-` and runs of spaces into single spaces, so `arrow_back` matches "arrow back". */
export function normalizeTerm(value: string): string {
  return (value ?? '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
}

/**
 * How well a name matches a search term, higher is better, 0 means no match.
 * Exact name 100, name starts with the term 80, a word starts with it 60, name contains it 40,
 * and a multi-word term whose words all appear somewhere 20.
 */
export function matchScore(name: string, term: string): number {
  const text = normalizeTerm(name);
  const needle = normalizeTerm(term);
  if (!needle) {
    return 0;
  }
  if (text === needle) {
    return 100;
  }
  if (text.startsWith(needle)) {
    return 80;
  }
  if (text.includes(` ${needle}`)) {
    return 60;
  }
  if (text.includes(needle)) {
    return 40;
  }
  const words = needle.split(' ');
  return words.length > 1 && words.every(word => text.includes(word)) ? 20 : 0;
}

export interface Ranked<T> {
  /** Best matches first, at most `limit` of them. */
  items: T[];
  /** How many items matched in all, before the limit. */
  total: number;
}

/**
 * Ranks items by `matchScore` against their name. Equal scores go to the higher `weight` first (icons that
 * exist in more libraries), then shorter names, then the input order.
 */
export function rankMatches<T>(
  items: readonly T[],
  term: string,
  nameOf: (item: T) => string,
  limit: number,
  weight: (item: T) => number = () => 0
): Ranked<T> {
  const scored: { item: T; score: number; length: number; weight: number; order: number }[] = [];
  items.forEach((item, order) => {
    const name = nameOf(item);
    const score = matchScore(name, term);
    if (score > 0) {
      scored.push({ item, score, length: name.length, weight: weight(item), order });
    }
  });
  scored.sort((a, b) => b.score - a.score || b.weight - a.weight || a.length - b.length || a.order - b.order);
  return { items: scored.slice(0, limit).map(entry => entry.item), total: scored.length };
}
