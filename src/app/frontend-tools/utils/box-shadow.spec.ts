import {
  boxShadowCss, boxShadowTailwind, boxShadowValue, DEFAULT_LAYER, layerCss, MAX_LAYERS, parseBoxShadow, SHADOW_PRESETS,
} from './box-shadow';

describe('box-shadow', () => {
  it('writes a layer with a translucent color and leaves out a zero spread', () => {
    expect(layerCss(DEFAULT_LAYER)).toBe('0 4px 12px rgba(0, 0, 0, 0.25)');
  });

  it('writes spread, inset and an opaque color as hex', () => {
    expect(layerCss({ x: 2, y: -3, blur: 0, spread: 5, color: '#FF0000', alpha: 1, inset: true })).toBe('inset 2px -3px 0 5px #ff0000');
  });

  it('never prints -0 or long decimals', () => {
    expect(layerCss({ ...DEFAULT_LAYER, x: -0.001, y: 1.23456, alpha: 0.333333 })).toBe('0 1.23px 12px rgba(0, 0, 0, 0.33)');
  });

  it('joins layers and falls back to none', () => {
    expect(boxShadowValue([])).toBe('none');
    expect(boxShadowValue([DEFAULT_LAYER, { ...DEFAULT_LAYER, y: 1 }])).toBe('0 4px 12px rgba(0, 0, 0, 0.25), 0 1px 12px rgba(0, 0, 0, 0.25)');
  });

  it('puts each layer on its own line only when there are several', () => {
    expect(boxShadowCss([DEFAULT_LAYER])).toBe('box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);');
    expect(boxShadowCss([DEFAULT_LAYER, DEFAULT_LAYER])).toBe('box-shadow:\n  0 4px 12px rgba(0, 0, 0, 0.25),\n  0 4px 12px rgba(0, 0, 0, 0.25);');
  });

  it('makes a Tailwind arbitrary value', () => {
    expect(boxShadowTailwind([DEFAULT_LAYER])).toBe('shadow-[0_4px_12px_rgba(0,0,0,0.25)]');
  });

  describe('parseBoxShadow', () => {
    it('reads what it writes, for every preset', () => {
      for (const preset of SHADOW_PRESETS) {
        const css = boxShadowCss(preset.layers);
        const read = parseBoxShadow(css);
        expect(read).not.toBeNull();
        expect(boxShadowCss(read!)).toBe(css);
      }
    });

    it('reads commas inside colors and the inset keyword in either position', () => {
      const [first, second] = parseBoxShadow('0 1px 2px rgba(0, 0, 0, .5), #00f 2px 3px 4px 5px inset')!;
      expect(first).toEqual({ x: 0, y: 1, blur: 2, spread: 0, color: '#000000', alpha: 0.5, inset: false });
      expect(second).toEqual({ x: 2, y: 3, blur: 4, spread: 5, color: '#0000FF', alpha: 1, inset: true });
    });

    it('accepts the property name, a trailing semicolon and named colors', () => {
      expect(parseBoxShadow('box-shadow: 1px 1px red;')![0].color).toBe('#FF0000');
      expect(parseBoxShadow('1px 1px')![0].color).toBe('#000000');
    });

    it('treats none as no layers', () => {
      expect(parseBoxShadow('none')).toEqual([]);
    });

    it('refuses what it cannot draw', () => {
      expect(parseBoxShadow('')).toBeNull();
      expect(parseBoxShadow('1px')).toBeNull();
      expect(parseBoxShadow('0 0.5rem 1rem red')).toBeNull();
      expect(parseBoxShadow('0 0 var(--blur) red')).toBeNull();
      expect(parseBoxShadow('0 0 1px notacolor')).toBeNull();
      expect(parseBoxShadow(Array(MAX_LAYERS + 1).fill('0 0 1px red').join(','))).toBeNull();
    });
  });
});
