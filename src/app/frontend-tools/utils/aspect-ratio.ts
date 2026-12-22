import { round } from './css-format';

export interface Ratio {
  readonly w: number;
  readonly h: number;
}

export type RatioFormat = 'css' | 'tailwind';

export interface CommonRatio extends Ratio {
  readonly label: string;
  readonly use: string;
}

export const COMMON_RATIOS: readonly CommonRatio[] = [
  { w: 1, h: 1, label: '1:1', use: 'Square, avatars' },
  { w: 5, h: 4, label: '5:4', use: 'Large format photos' },
  { w: 4, h: 3, label: '4:3', use: 'Classic screens, tablets' },
  { w: 3, h: 2, label: '3:2', use: 'Photography' },
  { w: 16, h: 10, label: '16:10', use: 'Laptops' },
  { w: 16, h: 9, label: '16:9', use: 'HD video, most screens' },
  { w: 2, h: 1, label: '2:1', use: 'Banners, social cards' },
  { w: 21, h: 9, label: '21:9', use: 'Ultrawide' },
  { w: 4, h: 5, label: '4:5', use: 'Portrait posts' },
  { w: 3, h: 4, label: '3:4', use: 'Portrait' },
  { w: 9, h: 16, label: '9:16', use: 'Stories, vertical video' },
];

export const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const SCALE = 1000;

/** The simplest whole-number ratio of two sizes. Decimals count to three places. `null` for a missing or zero side. */
export function reduceRatio(width: number, height: number): Ratio | null {
  if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) {
    return null;
  }
  const w = Math.round(width * SCALE);
  const h = Math.round(height * SCALE);
  if (w === 0 || h === 0) {
    return null;
  }
  const divisor = gcd(w, h);
  return { w: w / divisor, h: h / divisor };
}

/** Reads `16:9`, `16/9`, `16 x 9` or a plain decimal such as `1.778`. */
export function parseRatio(text: string): Ratio | null {
  const pair = /^(\d+(?:\.\d+)?)\s*[:/xX×]\s*(\d+(?:\.\d+)?)$/.exec(text.trim());
  if (pair) {
    return reduceRatio(Number(pair[1]), Number(pair[2]));
  }
  return /^\d+(?:\.\d+)?$/.test(text.trim()) ? reduceRatio(Number(text), 1) : null;
}

export interface CommonMatch {
  readonly ratio: CommonRatio;
  /** How far the ratio is from the common one, in percent. 0 is exact. */
  readonly difference: number;
}

/** The common ratio nearest to a pair of sizes. */
export function closestCommon(width: number, height: number): CommonMatch | null {
  if (!(width > 0 && height > 0 && Number.isFinite(width) && Number.isFinite(height))) {
    return null;
  }
  const value = width / height;
  const scored = COMMON_RATIOS.map(ratio => ({ ratio, difference: (Math.abs(value - ratio.w / ratio.h) / (ratio.w / ratio.h)) * 100 }));
  return scored.reduce((best, entry) => (entry.difference < best.difference ? entry : best));
}

export const heightFor = (width: number, ratio: Ratio): number => (width * ratio.h) / ratio.w;

export const widthFor = (height: number, ratio: Ratio): number => (height * ratio.w) / ratio.h;

/** Ratios whose terms are large, such as 683:384 from 1366x768, are written as a decimal. */
const isTidy = (ratio: Ratio): boolean => ratio.w <= 100 && ratio.h <= 100;

export function ratioCss(ratio: Ratio): string {
  return isTidy(ratio) ? `aspect-ratio: ${ratio.w} / ${ratio.h};` : `aspect-ratio: ${round(ratio.w / ratio.h, 4)};`;
}

export function ratioTailwind(ratio: Ratio): string {
  if (ratio.w === 16 && ratio.h === 9) {
    return 'aspect-video';
  }
  if (ratio.w === 1 && ratio.h === 1) {
    return 'aspect-square';
  }
  return isTidy(ratio) ? `aspect-[${ratio.w}/${ratio.h}]` : `aspect-[${round(ratio.w / ratio.h, 4)}]`;
}

export function formatRatio(ratio: Ratio, format: RatioFormat): string {
  return format === 'tailwind' ? ratioTailwind(ratio) : ratioCss(ratio);
}

/** The old padding-top trick for browsers without `aspect-ratio`, as a percentage of the width. */
export function paddingTopPercent(ratio: Ratio): number {
  return round((ratio.h / ratio.w) * 100, 4);
}

export const TABLE_WIDTHS: readonly number[] = [320, 480, 640, 768, 1024, 1280, 1920, 2560];
