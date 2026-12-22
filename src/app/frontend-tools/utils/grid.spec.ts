import { tailwindSpacing, tailwindValue } from './css-format';
import { DEFAULT_GRID, GRID_PRESETS, gridCss, GridSpec, gridTailwind, MAX_TRACKS, parseTracks, tracksValue } from './grid';

const spec = (change: Partial<GridSpec> = {}): GridSpec => ({ ...DEFAULT_GRID, items: [], ...change });

describe('grid', () => {
  describe('parseTracks', () => {
    it('reads units, keywords and repeat()', () => {
      expect(parseTracks('240px 1fr')).toEqual([{ size: 240, unit: 'px' }, { size: 1, unit: 'fr' }]);
      expect(parseTracks('auto min-content max-content')?.map(track => track.unit)).toEqual(['auto', 'min-content', 'max-content']);
      expect(parseTracks('repeat(3, 1fr) 50%')?.length).toBe(4);
      expect(parseTracks('0.5fr 1.5fr')?.map(track => track.size)).toEqual([0.5, 1.5]);
    });

    it('treats empty text as no tracks', () => {
      expect(parseTracks('')).toEqual([]);
      expect(parseTracks('   ')).toEqual([]);
    });

    it('refuses what it cannot draw', () => {
      for (const text of ['minmax(100px, 1fr)', '10', 'fit-content(20px)', '1em', '0fr', 'repeat(0, 1fr)', 'repeat(auto-fit, 100px)', '[a] 1fr', 'repeat(2, 1fr 2fr)']) {
        expect(parseTracks(text)).withContext(text).toBeNull();
      }
    });

    it('refuses more tracks than the limit', () => {
      expect(parseTracks(`repeat(${MAX_TRACKS}, 1fr)`)?.length).toBe(MAX_TRACKS);
      expect(parseTracks(`repeat(${MAX_TRACKS}, 1fr) 1fr`)).toBeNull();
    });
  });

  describe('tracksValue', () => {
    it('collapses runs of equal tracks into repeat()', () => {
      expect(tracksValue(parseTracks('1fr 1fr 1fr')!)).toBe('repeat(3, 1fr)');
      expect(tracksValue(parseTracks('240px 1fr')!)).toBe('240px 1fr');
      expect(tracksValue(parseTracks('auto 1fr 1fr auto')!)).toBe('auto repeat(2, 1fr) auto');
    });
  });

  describe('CSS', () => {
    it('writes the container for the starting state', () => {
      expect(gridCss(spec())).toBe('.container {\n  display: grid;\n  grid-template-columns: repeat(3, 1fr);\n  gap: 12px;\n}');
    });

    it('writes rows, unequal gaps and alignment', () => {
      const css = gridCss(spec({ rows: parseTracks('auto 1fr')!, columnGap: 8, rowGap: 16, justifyItems: 'center', alignItems: 'end' }));
      expect(css).toContain('grid-template-rows: auto 1fr;');
      expect(css).toContain('gap: 16px 8px;');
      expect(css).toContain('justify-items: center;');
      expect(css).toContain('align-items: end;');
    });

    it('leaves out the gap when both are zero', () => {
      expect(gridCss(spec({ columnGap: 0, rowGap: 0 }))).not.toContain('gap');
    });

    it('writes a responsive grid with minmax and ignores fixed rows', () => {
      const css = gridCss(spec({ mode: 'responsive', minWidth: 220, fill: 'auto-fill', rows: parseTracks('1fr')! }));
      expect(css).toContain('grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));');
      expect(css).not.toContain('grid-template-rows');
    });

    it('places items that are not automatic', () => {
      const css = gridCss(spec({
        items: [
          { colStart: 0, colSpan: 1, rowStart: 0, rowSpan: 1 },
          { colStart: 1, colSpan: 2, rowStart: 2, rowSpan: 1 },
          { colStart: 0, colSpan: 3, rowStart: 3, rowSpan: 2 },
          { colStart: 2, colSpan: 1, rowStart: 0, rowSpan: 1 },
        ],
      }));
      expect(css).not.toContain('.item-1');
      expect(css).toContain('.item-2 {\n  grid-column: 1 / span 2;\n  grid-row: 2;\n}');
      expect(css).toContain('.item-3 {\n  grid-column: span 3;\n  grid-row: 3 / span 2;\n}');
      expect(css).toContain('.item-4 {\n  grid-column: 2;\n}');
    });
  });

  describe('Tailwind', () => {
    it('uses grid-cols-N for equal columns and arbitrary values otherwise', () => {
      expect(gridTailwind(spec())).toBe('Container: grid grid-cols-3 gap-3');
      expect(gridTailwind(spec({ columns: parseTracks('240px 1fr')!, rows: parseTracks('auto 1fr')!, columnGap: 0, rowGap: 0 })))
        .toBe('Container: grid grid-cols-[240px_1fr] grid-rows-[auto_1fr]');
    });

    it('writes responsive columns, split gaps and alignment', () => {
      expect(gridTailwind(spec({ mode: 'responsive', minWidth: 200, columnGap: 8, rowGap: 24, justifyItems: 'center', alignItems: 'start' })))
        .toBe('Container: grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-x-2 gap-y-6 justify-items-center items-start');
    });

    it('lists item placement classes', () => {
      const items = [{ colStart: 1, colSpan: 2, rowStart: 0, rowSpan: 3 }];
      expect(gridTailwind(spec({ items, columnGap: 0, rowGap: 0 }))).toBe('Container: grid grid-cols-3\nItem 1: col-start-1 col-span-2 row-span-3');
    });
  });

  it('has presets whose tracks and items are readable', () => {
    for (const preset of GRID_PRESETS) {
      expect(parseTracks(preset.columns)).withContext(preset.id).not.toBeNull();
      expect(parseTracks(preset.rows)).withContext(preset.id).not.toBeNull();
    }
  });
});

describe('css-format helpers', () => {
  it('uses the default Tailwind spacing steps and falls back to arbitrary values', () => {
    expect(tailwindSpacing(16)).toBe('4');
    expect(tailwindSpacing(10)).toBe('2.5');
    expect(tailwindSpacing(18)).toBe('[18px]');
    expect(tailwindSpacing(200)).toBe('[200px]');
  });

  it('turns spaces into underscores and drops the space after commas', () => {
    expect(tailwindValue('repeat(3, 1fr) auto')).toBe('repeat(3,1fr)_auto');
  });
});
