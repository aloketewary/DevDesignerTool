import {
  closestCommon, formatRatio, gcd, heightFor, paddingTopPercent, parseRatio, ratioCss, reduceRatio, widthFor,
} from './aspect-ratio';

describe('aspect-ratio', () => {
  it('finds the greatest common divisor', () => {
    expect(gcd(1920, 1080)).toBe(120);
    expect(gcd(7, 13)).toBe(1);
  });

  describe('reduceRatio', () => {
    it('reduces whole sizes', () => {
      expect(reduceRatio(1920, 1080)).toEqual({ w: 16, h: 9 });
      expect(reduceRatio(800, 800)).toEqual({ w: 1, h: 1 });
      expect(reduceRatio(1080, 1920)).toEqual({ w: 9, h: 16 });
    });

    it('handles decimals to three places', () => {
      expect(reduceRatio(1.5, 1)).toEqual({ w: 3, h: 2 });
    });

    it('keeps an odd size as a big ratio', () => {
      expect(reduceRatio(1366, 768)).toEqual({ w: 683, h: 384 });
    });

    it('refuses zero, negative and missing sizes', () => {
      expect(reduceRatio(0, 10)).toBeNull();
      expect(reduceRatio(-4, 3)).toBeNull();
      expect(reduceRatio(NaN, 3)).toBeNull();
      expect(reduceRatio(0.0001, 3)).toBeNull();
    });
  });

  describe('parseRatio', () => {
    it('reads the usual spellings', () => {
      for (const text of ['16:9', '16/9', '16 x 9', '16×9', ' 32:18 ']) {
        expect(parseRatio(text)).withContext(text).toEqual({ w: 16, h: 9 });
      }
    });

    it('reads a decimal as width to 1', () => {
      expect(parseRatio('1.5')).toEqual({ w: 3, h: 2 });
    });

    it('refuses other text', () => {
      expect(parseRatio('')).toBeNull();
      expect(parseRatio('wide')).toBeNull();
      expect(parseRatio('16:0')).toBeNull();
    });
  });

  describe('closestCommon', () => {
    it('is exact for a common ratio', () => {
      const match = closestCommon(1920, 1080)!;
      expect(match.ratio.label).toBe('16:9');
      expect(match.difference).toBe(0);
    });

    it('finds the nearest for an odd size', () => {
      const match = closestCommon(1366, 768)!;
      expect(match.ratio.label).toBe('16:9');
      expect(match.difference).toBeLessThan(0.1);
      expect(closestCommon(1000, 1000)!.ratio.label).toBe('1:1');
      expect(closestCommon(1080, 1350)!.ratio.label).toBe('4:5');
    });

    it('refuses a missing size', () => {
      expect(closestCommon(0, 5)).toBeNull();
    });
  });

  it('scales a size along the ratio', () => {
    expect(heightFor(1280, { w: 16, h: 9 })).toBe(720);
    expect(widthFor(720, { w: 16, h: 9 })).toBe(1280);
    expect(heightFor(100, { w: 3, h: 2 })).toBeCloseTo(66.67, 2);
  });

  describe('output', () => {
    it('writes aspect-ratio', () => {
      expect(ratioCss({ w: 16, h: 9 })).toBe('aspect-ratio: 16 / 9;');
      expect(ratioCss({ w: 683, h: 384 })).toBe('aspect-ratio: 1.7786;');
    });

    it('writes Tailwind classes, with shortcuts for 16:9 and 1:1', () => {
      expect(formatRatio({ w: 16, h: 9 }, 'tailwind')).toBe('aspect-video');
      expect(formatRatio({ w: 1, h: 1 }, 'tailwind')).toBe('aspect-square');
      expect(formatRatio({ w: 4, h: 3 }, 'tailwind')).toBe('aspect-[4/3]');
      expect(formatRatio({ w: 683, h: 384 }, 'tailwind')).toBe('aspect-[1.7786]');
    });

    it('gives the padding-top percentage', () => {
      expect(paddingTopPercent({ w: 16, h: 9 })).toBe(56.25);
      expect(paddingTopPercent({ w: 4, h: 3 })).toBe(75);
    });
  });
});
