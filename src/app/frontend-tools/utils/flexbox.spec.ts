import { DEFAULT_FLEX, DEFAULT_FLEX_ITEM, flexCss, flexTailwind, FlexSpec } from './flexbox';

const spec = (change: Partial<FlexSpec> = {}): FlexSpec => ({ ...DEFAULT_FLEX, ...change });

describe('flexbox', () => {
  describe('CSS', () => {
    it('writes display, and the default gap, for the starting state', () => {
      expect(flexCss(DEFAULT_FLEX)).toBe('.container {\n  display: flex;\n  gap: 12px;\n}');
    });

    it('leaves out values that match the CSS defaults', () => {
      expect(flexCss(spec({ gap: 0 }))).toBe('.container {\n  display: flex;\n}');
    });

    it('writes each changed container property', () => {
      const css = flexCss(spec({ direction: 'column', wrap: 'wrap', justify: 'space-between', align: 'center', alignContent: 'flex-end', gap: 8 }));
      expect(css).toBe([
        '.container {', '  display: flex;', '  flex-direction: column;', '  flex-wrap: wrap;', '  justify-content: space-between;',
        '  align-items: center;', '  align-content: flex-end;', '  gap: 8px;', '}',
      ].join('\n'));
    });

    it('ignores align-content when the items cannot wrap', () => {
      expect(flexCss(spec({ gap: 0, alignContent: 'center' }))).not.toContain('align-content');
    });

    it('writes a rule only for items that differ from the defaults', () => {
      const items = [DEFAULT_FLEX_ITEM, { ...DEFAULT_FLEX_ITEM, grow: 1, basis: 120 }, { ...DEFAULT_FLEX_ITEM, alignSelf: 'center' as const, order: -1 }];
      const css = flexCss(spec({ gap: 0, items }));
      expect(css).toContain('.item-2 {\n  flex: 1 1 120px;\n}');
      expect(css).toContain('.item-3 {\n  align-self: center;\n  order: -1;\n}');
      expect(css).not.toContain('.item-1');
    });

    it('writes the flex shorthand when only shrink changes', () => {
      expect(flexCss(spec({ gap: 0, items: [{ ...DEFAULT_FLEX_ITEM, shrink: 0 }] }))).toContain('flex: 0 0 auto;');
    });
  });

  describe('Tailwind', () => {
    it('writes the container classes', () => {
      expect(flexTailwind(DEFAULT_FLEX)).toBe('Container: flex gap-3');
      expect(flexTailwind(spec({ direction: 'column-reverse', wrap: 'wrap-reverse', justify: 'space-evenly', align: 'baseline', alignContent: 'center', gap: 18 })))
        .toBe('Container: flex flex-col-reverse flex-wrap-reverse justify-evenly items-baseline content-center gap-[18px]');
    });

    it('lists the classes of the items that have any', () => {
      const items = [
        DEFAULT_FLEX_ITEM,
        { grow: 1, shrink: 0, basis: 200, alignSelf: 'flex-end' as const, order: 2 },
        { ...DEFAULT_FLEX_ITEM, grow: 3, order: -1 },
      ];
      expect(flexTailwind(spec({ gap: 0, items }))).toBe(
        'Container: flex\nItem 2: grow shrink-0 basis-[200px] self-end order-2\nItem 3: grow-[3] order-[-1]'
      );
    });
  });
});
