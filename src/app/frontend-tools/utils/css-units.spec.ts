import { contextError, convertAll, DEFAULT_CONTEXT, formatNumber, pxToRelative } from './css-units';

describe('css-units', () => {
  describe('convertAll', () => {
    it('converts from px with the default root size', () => {
      const result = convertAll(24, 'px', DEFAULT_CONTEXT);
      expect(result.rem).toBe(1.5);
      expect(result.em).toBe(1.5);
      expect(result.pt).toBeCloseTo(18, 10);
      expect(result['%']).toBeCloseTo(150, 10);
    });

    it('follows a custom root size for rem and a custom parent size for em', () => {
      const result = convertAll(1.5, 'rem', { root: 10, parent: 20 });
      expect(result.px).toBe(15);
      expect(result.em).toBeCloseTo(0.75, 10);
      expect(result['%']).toBeCloseTo(75, 10);
    });

    it('converts from points and percent', () => {
      expect(convertAll(12, 'pt', DEFAULT_CONTEXT).px).toBeCloseTo(16, 10);
      expect(convertAll(200, '%', { root: 16, parent: 10 }).px).toBeCloseTo(20, 10);
    });

    it('returns the input unchanged for its own unit', () => {
      expect(convertAll(7, 'em', { root: 16, parent: 12 }).em).toBeCloseTo(7, 10);
    });
  });

  it('validates the context', () => {
    expect(contextError(DEFAULT_CONTEXT)).toBeNull();
    expect(contextError({ root: 0, parent: 16 })).not.toBeNull();
    expect(contextError({ root: 16, parent: NaN })).not.toBeNull();
  });

  it('formats without trailing zeros', () => {
    expect(formatNumber(1.5)).toBe('1.5');
    expect(formatNumber(0.333333)).toBe('0.3333');
    expect(formatNumber(-0.00001)).toBe('0');
  });

  describe('pxToRelative', () => {
    it('converts px lengths and counts them', () => {
      const result = pxToRelative('a{margin:16px 8px;padding:-24px}', 'rem', DEFAULT_CONTEXT, true);
      expect(result.css).toBe('a{margin:1rem 0.5rem;padding:-1.5rem}');
      expect(result.count).toBe(3);
    });

    it('uses the parent size for em and the root size for rem', () => {
      expect(pxToRelative('x{font-size:20px}', 'em', { root: 16, parent: 10 }, true).css).toBe('x{font-size:2em}');
      expect(pxToRelative('x{font-size:20px}', 'rem', { root: 10, parent: 16 }, true).css).toBe('x{font-size:2rem}');
    });

    it('keeps 1px when asked, and converts it otherwise', () => {
      expect(pxToRelative('border:1px solid;margin:-1px', 'rem', DEFAULT_CONTEXT, true)).toEqual({ css: 'border:1px solid;margin:-1px', count: 0 });
      expect(pxToRelative('border:1px solid', 'rem', DEFAULT_CONTEXT, false).css).toBe('border:0.0625rem solid');
    });

    it('writes zero without a unit', () => {
      expect(pxToRelative('margin:0px', 'rem', DEFAULT_CONTEXT, true).css).toBe('margin:0');
    });

    it('leaves url(), names and other units alone', () => {
      const css = 'a{background:url(img-16px.png);width:calc(100% - 32px);--gap-4px:2em;top:1.5vh}';
      const result = pxToRelative(css, 'rem', DEFAULT_CONTEXT, true);
      expect(result.css).toBe('a{background:url(img-16px.png);width:calc(100% - 2rem);--gap-4px:2em;top:1.5vh}');
      expect(result.count).toBe(1);
    });

    it('reads decimals with and without a leading zero', () => {
      expect(pxToRelative('a{margin:.5px 0.25px}', 'rem', DEFAULT_CONTEXT, false).css).toBe('a{margin:0.0313rem 0.0156rem}');
    });
  });
});
