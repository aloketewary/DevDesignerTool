import { hexToRgb } from '../../colors/utils/color-utils';

/** Rounds to `places` decimals and never returns -0. */
export function round(value: number, places = 2): number {
  const factor = 10 ** places;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));

/** A CSS length: `0` stays unitless, anything else gets `unit`. */
export function lengthCss(value: number, unit = 'px'): string {
  const rounded = round(value);
  return rounded === 0 ? '0' : `${rounded}${unit}`;
}

/** `#rrggbb` when opaque, `rgba(r, g, b, a)` otherwise. */
export function colorCss(color: string, alpha: number): string {
  const rgb = hexToRgb(color) ?? [0, 0, 0];
  const a = round(clamp(alpha, 0, 1));
  return a >= 1 ? `#${rgb.map(part => part.toString(16).padStart(2, '0')).join('')}` : `rgba(${rgb.join(', ')}, ${a})`;
}

/** Turns a CSS value into a Tailwind arbitrary value body: no spaces after commas, other spaces as underscores. */
export function tailwindValue(css: string): string {
  return css.replace(/,\s+/g, ',').replace(/ /g, '_');
}

/** The steps of Tailwind's default spacing scale, in units of 4px. */
const SPACING_STEPS = new Set([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96]);

/** The Tailwind spacing suffix for a px value: `4` for 16px, `[18px]` when the default scale has no step for it. */
export function tailwindSpacing(px: number): string {
  const value = round(px);
  return SPACING_STEPS.has(value / 4) ? `${value / 4}` : `[${value}px]`;
}
