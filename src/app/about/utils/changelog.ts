import { AboutModel } from '../model/about.model';

/** How many entries the changelog shows at first, and how many each "show more" adds. */
export const CHANGELOG_PAGE_SIZE = 12;

export interface ChangelogEntry {
  /** Parsed date, or null when the entry has none we can read. */
  readonly date: Date | null;
  /** Type such as `FEATURE` or `FIX`, upper case. */
  readonly type: string;
  readonly title: string;
  readonly text: string;
}

export interface ChangelogMonth {
  /** `2026-12`, or `undated`. */
  readonly key: string;
  /** A date inside the month, for the heading. Null for entries without a date. */
  readonly date: Date | null;
  readonly entries: readonly ChangelogEntry[];
}

function parseDate(value: unknown): Date | null {
  const date = value instanceof Date ? value : new Date(String(value ?? ''));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Entries with readable dates, newest first. Entries without a date keep their order and go last. */
export function toEntries(items: readonly AboutModel[]): ChangelogEntry[] {
  const entries = items.map((item, index) => ({
    index,
    entry: {
      date: parseDate(item.logDate),
      type: (item.header?.firstText ?? '').trim().toUpperCase() || 'OTHER',
      title: (item.header?.secondText ?? '').trim(),
      text: (item.description ?? '').trim()
    }
  }));
  return entries
    .sort((a, b) => {
      if (a.entry.date && b.entry.date) {
        return b.entry.date.getTime() - a.entry.date.getTime() || a.index - b.index;
      }
      return a.entry.date ? -1 : b.entry.date ? 1 : a.index - b.index;
    })
    .map(item => item.entry);
}

/** Types in use with how many entries each has, most used first. */
export function typeCounts(entries: readonly ChangelogEntry[]): { type: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    counts.set(entry.type, (counts.get(entry.type) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));
}

/** Groups entries, already newest first, into calendar months in the same order. */
export function groupByMonth(entries: readonly ChangelogEntry[]): ChangelogMonth[] {
  const months: { key: string; date: Date | null; entries: ChangelogEntry[] }[] = [];
  for (const entry of entries) {
    const key = entry.date ? `${entry.date.getFullYear()}-${String(entry.date.getMonth() + 1).padStart(2, '0')}` : 'undated';
    const last = months[months.length - 1];
    if (last && last.key === key) {
      last.entries.push(entry);
    } else {
      months.push({ key, date: entry.date, entries: [entry] });
    }
  }
  return months;
}
