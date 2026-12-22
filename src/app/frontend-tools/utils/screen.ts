import { round } from './css-format';

export type ViewportUnit = 'px' | 'vw' | 'vh' | 'vmin' | 'vmax';

export const VIEWPORT_UNITS: readonly ViewportUnit[] = ['px', 'vw', 'vh', 'vmin', 'vmax'];

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export const isPositive = (...values: number[]): boolean => values.every(value => Number.isFinite(value) && value > 0);

/** Pixels in one of each unit for this viewport: 1vw is 1% of the width, 1vmin is 1% of the shorter side. */
function pxPer(unit: ViewportUnit, viewport: Viewport): number {
  const { width, height } = viewport;
  return { px: 1, vw: width / 100, vh: height / 100, vmin: Math.min(width, height) / 100, vmax: Math.max(width, height) / 100 }[unit];
}

export function viewportConvert(value: number, from: ViewportUnit, viewport: Viewport): Record<ViewportUnit, number> {
  const px = value * pxPer(from, viewport);
  return Object.fromEntries(VIEWPORT_UNITS.map(unit => [unit, px / pxPer(unit, viewport)])) as Record<ViewportUnit, number>;
}

/** Pixels per inch of a screen from its pixel size and the length of its diagonal in inches. */
export function pixelsPerInch(width: number, height: number, diagonalInches: number): number | null {
  return isPositive(width, height, diagonalInches) ? Math.hypot(width, height) / diagonalInches : null;
}

/** The size in CSS px that a screen of `width` by `height` device pixels reports at a device pixel ratio. */
export function cssViewport(width: number, height: number, ratio: number): Viewport | null {
  return isPositive(width, height, ratio) ? { width: round(width / ratio), height: round(height / ratio) } : null;
}

export interface Density {
  /** Android density bucket, such as `xxhdpi`. */
  readonly android: string;
  /** Android scale factor of that bucket: 1 for mdpi, 3 for xxhdpi. */
  readonly androidScale: number;
  /** Whether the ratio is exactly the bucket's scale. */
  readonly exact: boolean;
  /** `@2x` or `@3x` for the whole ratios iOS uses, otherwise `null`. */
  readonly ios: string | null;
}

const BUCKETS: readonly { readonly name: string; readonly scale: number }[] = [
  { name: 'ldpi', scale: 0.75 }, { name: 'mdpi', scale: 1 }, { name: 'hdpi', scale: 1.5 }, { name: 'xhdpi', scale: 2 },
  { name: 'xxhdpi', scale: 3 }, { name: 'xxxhdpi', scale: 4 },
];

/** The nearest Android density bucket for a device pixel ratio, and the iOS image scale when it is a whole number. */
export function densityBucket(ratio: number): Density | null {
  if (!isPositive(ratio)) {
    return null;
  }
  const nearest = BUCKETS.reduce((best, bucket) => (Math.abs(bucket.scale - ratio) < Math.abs(best.scale - ratio) ? bucket : best));
  return {
    android: nearest.name,
    androidScale: nearest.scale,
    exact: nearest.scale === ratio,
    ios: Number.isInteger(ratio) && ratio >= 1 && ratio <= 3 ? `@${ratio}x` : null,
  };
}

export interface Paper {
  readonly id: string;
  readonly label: string;
  readonly widthMm: number;
  readonly heightMm: number;
}

export const PAPER_SIZES: readonly Paper[] = [
  { id: 'a3', label: 'A3', widthMm: 297, heightMm: 420 },
  { id: 'a4', label: 'A4', widthMm: 210, heightMm: 297 },
  { id: 'a5', label: 'A5', widthMm: 148, heightMm: 210 },
  { id: 'letter', label: 'US Letter', widthMm: 215.9, heightMm: 279.4 },
  { id: 'photo', label: '4 x 6 in', widthMm: 101.6, heightMm: 152.4 },
];

export interface PrintSize {
  /** Whole pixels needed at the chosen DPI. */
  readonly width: number;
  readonly height: number;
  readonly widthInches: number;
  readonly heightInches: number;
}

const MM_PER_INCH = 25.4;

export function printSize(widthMm: number, heightMm: number, dpi: number): PrintSize | null {
  if (!isPositive(widthMm, heightMm, dpi)) {
    return null;
  }
  return {
    width: Math.round((widthMm / MM_PER_INCH) * dpi),
    height: Math.round((heightMm / MM_PER_INCH) * dpi),
    widthInches: round(widthMm / MM_PER_INCH),
    heightInches: round(heightMm / MM_PER_INCH),
  };
}
