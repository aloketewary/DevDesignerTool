import { round } from './css-format';

export type CssUnit = 'px' | 'rem' | 'em' | 'pt' | '%';
export type RelativeUnit = 'rem' | 'em';

export const CSS_UNITS: readonly CssUnit[] = ['px', 'rem', 'em', 'pt', '%'];

export interface UnitContext {
  /** What 1rem is, in px. Browsers use 16 unless the user changed it. */
  readonly root: number;
  /** What 1em is, in px: the font size of the parent. Also the 100% of a font-size percentage. */
  readonly parent: number;
}

export const DEFAULT_CONTEXT: UnitContext = { root: 16, parent: 16 };

export function contextError(context: UnitContext): string | null {
  return [context.root, context.parent].every(value => Number.isFinite(value) && value > 0)
    ? null
    : 'The root size and the parent size must be numbers above 0.';
}

/** Pixels in one unit. A point is 1/72 inch and a CSS inch is 96px. */
function pxPer(unit: CssUnit, context: UnitContext): number {
  return { px: 1, rem: context.root, em: context.parent, pt: 96 / 72, '%': context.parent / 100 }[unit];
}

export function convertAll(value: number, from: CssUnit, context: UnitContext): Record<CssUnit, number> {
  const px = value * pxPer(from, context);
  return Object.fromEntries(CSS_UNITS.map(unit => [unit, px / pxPer(unit, context)])) as Record<CssUnit, number>;
}

/** Up to four decimals, without trailing zeros. */
export function formatNumber(value: number, places = 4): string {
  return String(round(value, places));
}

export interface CssConversion {
  readonly css: string;
  /** How many lengths were changed. */
  readonly count: number;
}

const PX_VALUE = /url\([^)]*\)|(?<![\w.#-])(-?\d*\.?\d+)px\b/g;

/**
 * Rewrites every `px` length in a piece of CSS as rem or em. `url()` is left alone, and with `keepOnePixel`
 * so is `1px`, which is usually a hairline border that should not scale.
 */
export function pxToRelative(css: string, target: RelativeUnit, context: UnitContext, keepOnePixel: boolean): CssConversion {
  const factor = target === 'rem' ? context.root : context.parent;
  let count = 0;
  const converted = css.replace(PX_VALUE, (match: string, number: string | undefined) => {
    if (number === undefined) {
      return match;
    }
    const px = Number(number);
    if (keepOnePixel && Math.abs(px) === 1) {
      return match;
    }
    count++;
    return px === 0 ? '0' : `${formatNumber(px / factor)}${target}`;
  });
  return { css: converted, count };
}

/** Common sizes for the quick reference table. */
export const REFERENCE_PX: readonly number[] = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64];
