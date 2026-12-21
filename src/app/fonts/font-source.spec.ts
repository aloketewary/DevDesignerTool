import { FONT_SOURCES, sourceLabel, sourceOf } from './font-source';

describe('font sources', () => {
  it('treats a record without a source as Google Fonts', () => {
    expect(sourceOf({})).toBe('google');
    expect(sourceOf({ source: 'fontshare' })).toBe('fontshare');
  });

  it('names every source', () => {
    expect(FONT_SOURCES.map(info => sourceLabel(info.id))).toEqual(['Google Fonts', 'Fontsource', 'Fontshare']);
  });
});
