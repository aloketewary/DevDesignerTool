import { round } from './css-format';

export interface FluidOptions {
  /** Font size in px at and below the minimum viewport. */
  readonly minSize: number;
  /** Font size in px at and above the maximum viewport. */
  readonly maxSize: number;
  readonly minViewport: number;
  readonly maxViewport: number;
  /** What 1rem is in px. Browsers use 16 unless the user changed it. */
  readonly root: number;
}

export interface ScaleOptions extends FluidOptions {
  /** Step ratio at the minimum viewport, for example 1.2 (minor third). */
  readonly minRatio: number;
  /** Step ratio at the maximum viewport, for example 1.25 (major third). */
  readonly maxRatio: number;
}

export interface ScaleStep {
  readonly step: number;
  /** CSS custom property, such as `--step-0` or `--step--1`. */
  readonly name: string;
  readonly minSize: number;
  readonly maxSize: number;
  readonly clamp: string;
}

export const DEFAULT_SCALE: ScaleOptions = {
  minSize: 16, maxSize: 20, minViewport: 320, maxViewport: 1280, root: 16, minRatio: 1.2, maxRatio: 1.25,
};

export const SCALE_STEPS: readonly number[] = [-2, -1, 0, 1, 2, 3, 4, 5];

/** The first problem with the options, or `null` when they can be calculated. */
export function fluidError(options: FluidOptions): string | null {
  const { minSize, maxSize, minViewport, maxViewport, root } = options;
  if (![minSize, maxSize, minViewport, maxViewport, root].every(value => Number.isFinite(value) && value > 0)) {
    return 'Every size, viewport and the root size must be a number above 0.';
  }
  if (maxViewport <= minViewport) {
    return 'The maximum viewport must be wider than the minimum viewport.';
  }
  return null;
}

/** A warning for sizes that grow so much that browser zoom may not reach 200% (WCAG 1.4.4), or `null`. */
export function fluidWarning(options: FluidOptions): string | null {
  const big = Math.max(options.minSize, options.maxSize);
  const small = Math.min(options.minSize, options.maxSize);
  return big / small > 2.5
    ? 'The largest size is more than 2.5 times the smallest. Text may not reach 200% when people zoom, which WCAG 1.4.4 asks for.'
    : null;
}

const term = (value: number, unit: string, first: boolean): string =>
  first ? `${value}${unit}` : `${value < 0 ? '-' : '+'} ${Math.abs(value)}${unit}`;

/** `clamp(min, preferred, max)` in rem and vw. The preferred value is the straight line between the two sizes. */
export function fluidClamp(options: FluidOptions): string {
  const { minSize, maxSize, minViewport, maxViewport, root } = options;
  const rem = (px: number) => round(px / root, 4);
  if (minSize === maxSize) {
    return `${rem(minSize)}rem`;
  }
  const slope = (maxSize - minSize) / (maxViewport - minViewport);
  const vw = round(slope * 100, 4);
  const intercept = rem(minSize - slope * minViewport);
  const preferred = intercept === 0
    ? `${vw}vw`
    : `${term(vw, 'vw', true)} ${term(intercept, 'rem', false)}`;
  return `clamp(${rem(Math.min(minSize, maxSize))}rem, ${preferred}, ${rem(Math.max(minSize, maxSize))}rem)`;
}

/** The font size in px at one viewport width, which is what `fluidClamp` resolves to there. */
export function sizeAt(options: FluidOptions, viewport: number): number {
  const { minSize, maxSize, minViewport, maxViewport } = options;
  const slope = (maxSize - minSize) / (maxViewport - minViewport);
  const line = minSize + slope * (viewport - minViewport);
  return Math.min(Math.max(minSize, maxSize), Math.max(Math.min(minSize, maxSize), line));
}

/** One clamp per step. Each step multiplies the base size by the ratio, with a different ratio at each end. */
export function fluidScale(options: ScaleOptions, steps: readonly number[] = SCALE_STEPS): ScaleStep[] {
  return steps.map(step => {
    const minSize = round(options.minSize * options.minRatio ** step, 4);
    const maxSize = round(options.maxSize * options.maxRatio ** step, 4);
    return { step, name: `--step-${step}`, minSize, maxSize, clamp: fluidClamp({ ...options, minSize, maxSize }) };
  });
}

export function scaleCss(steps: readonly ScaleStep[]): string {
  return `:root {\n${steps.map(item => `  ${item.name}: ${item.clamp};`).join('\n')}\n}`;
}
