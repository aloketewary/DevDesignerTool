import { contrastRatio, hexToRgb, type Rgb } from './color-utils';
import { colorFormats, nearestCssName, nearestShade, parseColor, suggestForeground } from './color-tools';

describe('color-tools', () => {
  describe('parseColor', () => {
    it('reads hex with or without #, rgb(), hsl(), oklch() and CSS names', () => {
      expect(parseColor('#9575cd')?.hex).toBe('#9575CD');
      expect(parseColor('9575cd')?.hex).toBe('#9575CD');
      expect(parseColor('f00')?.hex).toBe('#FF0000');
      expect(parseColor('rgb(149, 117, 205)')?.hex).toBe('#9575CD');
      expect(parseColor('hsl(0 100% 50%)')?.hex).toBe('#FF0000');
      expect(parseColor('rebeccapurple')?.hex).toBe('#663399');
      expect(parseColor('oklch(62.8% 0.2577 29.23)')?.hex).toBe('#FF0000');
    });

    it('returns null for empty or invalid input', () => {
      expect(parseColor('')).toBeNull();
      expect(parseColor('not a color')).toBeNull();
      expect(parseColor('#12')).toBeNull();
    });
  });

  describe('colorFormats', () => {
    const byLabel = (hex: string, label: string) => colorFormats(hex).find(format => format.label === label)?.value;

    it('produces the developer formats', () => {
      expect(byLabel('#9575CD', 'RGB')).toBe('rgb(149, 117, 205)');
      expect(byLabel('#9575CD', 'HSL')).toBe('hsl(262, 47%, 63%)');
      expect(byLabel('#9575CD', 'Compose')).toBe('Color(0xFF9575CD)');
      expect(byLabel('#9575CD', 'CSS variable')).toBe('--color: #9575CD;');
      expect(byLabel('#FF0000', 'OKLCH')).toMatch(/^oklch\(62\.8% 0\.258 29\.2\)$/);
    });

    it('returns nothing for an invalid hex', () => {
      expect(colorFormats('nope')).toEqual([]);
    });
  });

  describe('nearest matches', () => {
    it('finds the closest CSS color name', () => {
      expect(nearestCssName('#663399')).toEqual({ name: 'rebeccapurple', hex: '#663399', exact: true });
      expect(nearestCssName('#FE0101')?.name).toBe('red');
    });

    it('finds the closest shade in a palette', () => {
      const shades = [
        { name: 'Red', weight: 500, hex: '#F44336' },
        { name: 'Blue', weight: 500, hex: '#2196F3' }
      ];
      expect(nearestShade('#F04030', shades)?.name).toBe('Red');
      expect(nearestShade('#F04030', [])).toBeNull();
    });
  });

  describe('suggestForeground', () => {
    it('returns null when the pair already passes', () => {
      expect(suggestForeground('#000000', '#FFFFFF')).toBeNull();
    });

    it('darkens a failing foreground on a light background until it reaches 4.5:1', () => {
      const suggestion = suggestForeground('#9575CD', '#FFFFFF');
      expect(suggestion).toBeTruthy();
      expect(contrastRatio(hexToRgb(suggestion as string) as Rgb, [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
    });

    it('lightens a failing foreground on a dark background', () => {
      const suggestion = suggestForeground('#333333', '#101414');
      expect(suggestion).toBeTruthy();
      expect(contrastRatio(hexToRgb(suggestion as string) as Rgb, hexToRgb('#101414') as Rgb)).toBeGreaterThanOrEqual(4.5);
    });
  });
});
