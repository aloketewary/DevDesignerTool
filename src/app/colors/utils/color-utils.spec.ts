import { contrastRatio, hexToRgb, needsLightText, rgbToCmyk, wcagLevel } from './color-utils';

describe('color-utils', () => {
  it('parses 6 and 3 digit hex, with or without #', () => {
    expect(hexToRgb('#FFEBEE')).toEqual([255, 235, 238]);
    expect(hexToRgb('f00')).toEqual([255, 0, 0]);
  });

  it('returns null for invalid hex', () => {
    expect(hexToRgb('#12345')).toBeNull();
    expect(hexToRgb('#GGGGGG')).toBeNull();
    expect(hexToRgb(undefined)).toBeNull();
  });

  it('converts RGB to CMYK', () => {
    expect(rgbToCmyk([0, 0, 0])).toEqual([0, 0, 0, 1]);
    expect(rgbToCmyk([255, 255, 255])).toEqual([0, 0, 0, 0]);
    const [c, m, y, k] = rgbToCmyk([255, 0, 0]);
    expect([c, m, y, k]).toEqual([0, 1, 1, 0]);
  });

  it('picks light text for dark colors and dark text for light colors', () => {
    expect(needsLightText(hexToRgb('#880E4F'))).toBe(true);
    expect(needsLightText(hexToRgb('#FFEBEE'))).toBe(false);
    expect(needsLightText(hexToRgb('#FFEB3B'))).toBe(false); // yellow 500
    expect(needsLightText(hexToRgb('#B71C1C'))).toBe(true);  // red 900
  });

  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 1);
    expect(contrastRatio([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 5);
  });

  it('maps ratios to WCAG levels', () => {
    expect(wcagLevel(21)).toBe('AAA');
    expect(wcagLevel(4.5)).toBe('AA');
    expect(wcagLevel(3.2)).toBe('AA Large');
    expect(wcagLevel(2)).toBe('Fail');
  });
});
