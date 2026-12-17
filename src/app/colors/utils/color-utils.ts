export type Rgb = [number, number, number];

/** Parses `#RGB`, `#RRGGBB` (with or without `#`). Returns null for anything else. */
export function hexToRgb(hex: string): Rgb | null {
  let digits = (hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(digits)) {
    digits = digits.split('').map(c => c + c).join('');
  }
  if (!/^[0-9a-f]{6}$/i.test(digits)) {
    return null;
  }
  return [
    parseInt(digits.substring(0, 2), 16),
    parseInt(digits.substring(2, 4), 16),
    parseInt(digits.substring(4, 6), 16)
  ];
}

/** Returns [c, m, y, k], each in the range 0..1. */
export function rgbToCmyk([r, g, b]: Rgb): [number, number, number, number] {
  const k = 1 - Math.max(r, g, b) / 255;
  if (k === 1) {
    return [0, 0, 0, 1];
  }
  return [
    (1 - r / 255 - k) / (1 - k),
    (1 - g / 255 - k) / (1 - k),
    (1 - b / 255 - k) / (1 - k),
    k
  ];
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function relativeLuminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG contrast ratio between two colors, 1 to 21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** WCAG level reached by a contrast ratio for normal-size text. */
export function wcagLevel(ratio: number): 'AAA' | 'AA' | 'AA Large' | 'Fail' {
  if (ratio >= 7) { return 'AAA'; }
  if (ratio >= 4.5) { return 'AA'; }
  if (ratio >= 3) { return 'AA Large'; }
  return 'Fail';
}

/** True when white text gives more contrast than black text on this color. */
export function needsLightText(rgb: Rgb): boolean {
  return contrastRatio(rgb, [255, 255, 255]) > contrastRatio(rgb, [0, 0, 0]);
}
