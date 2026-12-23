import { parse } from 'culori';
import { parseColor } from '../../colors/utils/color-tools';
import { colorCss, lengthCss, round, tailwindValue } from './css-format';

/** One layer of a `box-shadow`. Lengths are CSS pixels, `color` is `#RRGGBB` and `alpha` runs from 0 to 1. */
export interface ShadowLayer {
  readonly x: number;
  readonly y: number;
  readonly blur: number;
  readonly spread: number;
  readonly color: string;
  readonly alpha: number;
  readonly inset: boolean;
}

export type ShadowFormat = 'css' | 'tailwind';

export const MAX_LAYERS = 6;

export const DEFAULT_LAYER: ShadowLayer = { x: 0, y: 4, blur: 12, spread: 0, color: '#000000', alpha: 0.25, inset: false };

export interface ShadowPreset {
  readonly id: string;
  readonly label: string;
  readonly layers: readonly ShadowLayer[];
}

const layer = (x: number, y: number, blur: number, spread: number, alpha: number, color = '#000000', inset = false): ShadowLayer =>
  ({ x, y, blur, spread, color, alpha, inset });

export const SHADOW_PRESETS: readonly ShadowPreset[] = [
  { id: 'soft', label: 'Soft', layers: [layer(0, 4, 12, 0, 0.12)] },
  { id: 'layered', label: 'Layered', layers: [layer(0, 1, 1, 0, 0.08), layer(0, 2, 2, 0, 0.08), layer(0, 4, 4, 0, 0.08), layer(0, 8, 8, 0, 0.08), layer(0, 16, 16, 0, 0.08)] },
  { id: 'raised', label: 'Raised', layers: [layer(0, 10, 15, -3, 0.1), layer(0, 4, 6, -4, 0.1)] },
  { id: 'inset', label: 'Inset', layers: [layer(0, 2, 6, 0, 0.25, '#000000', true)] },
  { id: 'hard', label: 'Hard offset', layers: [layer(6, 6, 0, 0, 1)] },
  { id: 'glow', label: 'Glow', layers: [layer(0, 0, 24, 2, 0.6, '#6366F1')] },
];

/** One layer as CSS, such as `inset 0 4px 12px rgba(0, 0, 0, 0.25)`. A spread of 0 is left out. */
export function layerCss(item: ShadowLayer): string {
  const lengths = [item.x, item.y, item.blur];
  if (round(item.spread) !== 0) {
    lengths.push(item.spread);
  }
  return [item.inset ? 'inset' : '', ...lengths.map(value => lengthCss(value)), colorCss(item.color, item.alpha)].filter(Boolean).join(' ');
}

/** The value of the property, or `none` when there is no layer. */
export function boxShadowValue(layers: readonly ShadowLayer[]): string {
  return layers.length ? layers.map(layerCss).join(', ') : 'none';
}

/** The `box-shadow` declaration, with one layer per line when there is more than one. */
export function boxShadowCss(layers: readonly ShadowLayer[]): string {
  if (layers.length < 2) {
    return `box-shadow: ${boxShadowValue(layers)};`;
  }
  return `box-shadow:\n${layers.map(item => `  ${layerCss(item)}`).join(',\n')};`;
}

/** A Tailwind arbitrary value: spaces become underscores and commas lose their trailing space. */
export function boxShadowTailwind(layers: readonly ShadowLayer[]): string {
  return `shadow-[${tailwindValue(boxShadowValue(layers))}]`;
}

export function formatShadow(layers: readonly ShadowLayer[], format: ShadowFormat): string {
  return format === 'tailwind' ? boxShadowTailwind(layers) : boxShadowCss(layers);
}

/** Splits on `separator`, ignoring any inside parentheses (`rgba(0, 0, 0, 0.2)` stays whole). */
function splitOutside(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth = Math.max(0, depth - 1);
    }
    if (depth === 0 && separator.test(char)) {
      if (current) {
        parts.push(current);
      }
      current = '';
    } else {
      current += char;
    }
  }
  if (current) {
    parts.push(current);
  }
  return parts;
}

const LENGTH = /^[+-]?(\d+\.?\d*|\.\d+)(px)?$/i;

function parseLayer(text: string): ShadowLayer | null {
  let inset = false;
  const lengths: number[] = [];
  let color: string | null = null;
  for (const token of splitOutside(text.trim(), /\s/)) {
    if (token.toLowerCase() === 'inset') {
      inset = true;
    } else if (LENGTH.test(token)) {
      lengths.push(parseFloat(token));
    } else if (color === null) {
      color = token;
    } else {
      return null;
    }
  }
  if (lengths.length < 2 || lengths.length > 4) {
    return null;
  }
  let hex = '#000000';
  let alpha = 1;
  if (color !== null) {
    const parsed = parseColor(color);
    const detailed = parse(color);
    if (!parsed || !detailed) {
      return null;
    }
    hex = parsed.hex;
    alpha = round(detailed.alpha ?? 1);
  }
  const [x, y, blur = 0, spread = 0] = lengths;
  return { x, y, blur: Math.max(0, blur), spread, color: hex, alpha, inset };
}

/**
 * Reads a `box-shadow` value, with or without the `box-shadow:` prefix. Returns `null` when a layer
 * uses something this tool cannot draw, such as `rem` lengths, `var()` or `calc()`.
 */
export function parseBoxShadow(text: string): ShadowLayer[] | null {
  const value = text.trim().replace(/^box-shadow\s*:/i, '').replace(/;\s*$/, '').replace(/\s*!important$/i, '').trim();
  if (!value) {
    return null;
  }
  if (value.toLowerCase() === 'none') {
    return [];
  }
  const layers: ShadowLayer[] = [];
  for (const part of splitOutside(value, /,/)) {
    const parsed = parseLayer(part);
    if (!parsed) {
      return null;
    }
    layers.push(parsed);
  }
  return layers.length <= MAX_LAYERS ? layers : null;
}
