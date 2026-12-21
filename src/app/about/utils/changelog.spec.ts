import { AboutModel } from '../model/about.model';
import { groupByMonth, toEntries, typeCounts } from './changelog';

const item = (logDate: string, firstText: string, secondText: string, description = 'text') =>
  ({ logDate: logDate as unknown as Date, header: { firstText, secondText }, description }) as AboutModel;

describe('changelog utilities', () => {
  const items = [
    item('2026-11-02', 'fix', 'Older fix'),
    item('2026-12-18', 'FEATURE', 'Newest'),
    item('2026-12-01', 'FEATURE', 'Mid'),
    item('not a date', 'DATA', 'Undated')
  ];

  it('sorts newest first, keeps undated entries last, and upper-cases the type', () => {
    const entries = toEntries(items);
    expect(entries.map(entry => entry.title)).toEqual(['Newest', 'Mid', 'Older fix', 'Undated']);
    expect(entries[2].type).toBe('FIX');
    expect(entries[3].date).toBeNull();
  });

  it('keeps the original order for entries on the same moment', () => {
    const entries = toEntries([item('2026-12-01', 'A', 'first'), item('2026-12-01', 'A', 'second')]);
    expect(entries.map(entry => entry.title)).toEqual(['first', 'second']);
  });

  it('counts types, most used first', () => {
    expect(typeCounts(toEntries(items))).toEqual([
      { type: 'FEATURE', count: 2 },
      { type: 'DATA', count: 1 },
      { type: 'FIX', count: 1 }
    ]);
  });

  it('groups entries by calendar month in order, with undated entries in their own group', () => {
    const months = groupByMonth(toEntries(items));
    expect(months.map(month => month.key)).toEqual(['2026-12', '2026-11', 'undated']);
    expect(months[0].entries.length).toBe(2);
    expect(months[2].date).toBeNull();
  });

  it('labels an entry with no type as OTHER', () => {
    expect(toEntries([item('2026-12-01', '', 'x')])[0].type).toBe('OTHER');
  });
});
