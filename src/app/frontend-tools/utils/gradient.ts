import { clamp, colorCss, round, tailwindValue } from './css-format';

export type GradientKind = 'linear' | 'radial' | 'conic';
export type GradientShape = 'circle' | 'ellipse';
/** The color space the browser blends in. `oklch` avoids the grey middle of some sRGB blends. */
export type GradientSpace = 'srgb' | 'oklch';
export type GradientFormat = 'css' | 'tailwind';

export interface GradientStop {
  /** `#RRGGBB`. */
  readonly color: string;
  /** 0 to 1. */
  readonly alpha: number;
  /** 0 to 100, as a percentage along the gradient line. */
  readonly position: number;
}

export interface GradientSpec {
  readonly kind: GradientKind;
  /** Degrees. The direction of a linear gradient, or where a conic one starts. */
  readonly angle: number;
  readonly shape: GradientShape;
  readonly space: GradientSpace;
  readonly stops: readonly GradientStop[];
}

export const MIN_STOPS = 2;
export const MAX_STOPS = 8;

const stop = (color: string, position: number, alpha = 1): GradientStop => ({ color, position, alpha });

export interface GradientPreset {
  readonly id: string;
  readonly label: string;
  readonly spec: GradientSpec;
}

const base: Omit<GradientSpec, 'stops'> = { kind: 'linear', angle: 90, shape: 'circle', space: 'srgb' };

export const GRADIENT_PRESETS: readonly GradientPreset[] = [
  { id: 'sunset', label: 'Sunset', spec: { ...base, angle: 135, stops: [stop('#F97316', 0), stop('#EC4899', 55), stop('#6366F1', 100)] } },
  { id: 'ocean', label: 'Ocean', spec: { ...base, angle: 180, stops: [stop('#22D3EE', 0), stop('#2563EB', 100)] } },
  { id: 'aurora', label: 'Aurora', spec: { ...base, angle: 120, space: 'oklch', stops: [stop('#34D399', 0), stop('#3B82F6', 50), stop('#A855F7', 100)] } },
  { id: 'spotlight', label: 'Spotlight', spec: { ...base, kind: 'radial', stops: [stop('#FDE68A', 0), stop('#F59E0B', 40), stop('#1C1917', 100)] } },
  { id: 'wheel', label: 'Color wheel', spec: { ...base, kind: 'conic', angle: 0, space: 'oklch', stops: [stop('#EF4444', 0), stop('#EAB308', 33), stop('#22C55E', 66), stop('#EF4444', 100)] } },
  { id: 'fade', label: 'Fade out', spec: { ...base, angle: 180, stops: [stop('#000000', 0, 0.8), stop('#000000', 100, 0)] } },
];

const sorted = (stops: readonly GradientStop[]): GradientStop[] =>
  stops.map((item, index) => ({ item, index })).sort((a, b) => a.item.position - b.item.position || a.index - b.index).map(entry => entry.item);

/** The value of `background`, for example `linear-gradient(90deg, #f97316 0%, #6366f1 100%)`. Stops are written in position order. */
export function gradientValue(spec: GradientSpec): string {
  const interpolation = spec.space === 'oklch' ? ' in oklch' : '';
  const angle = `${round(clamp(spec.angle, 0, 360))}deg`;
  const head = {
    linear: `${angle}${interpolation}`,
    radial: `${spec.shape}${interpolation}`,
    conic: `from ${angle}${interpolation}`,
  }[spec.kind];
  const stops = sorted(spec.stops).map(item => `${colorCss(item.color, item.alpha)} ${round(clamp(item.position, 0, 100))}%`);
  return `${spec.kind}-gradient(${head}, ${stops.join(', ')})`;
}

export function gradientCss(spec: GradientSpec): string {
  return `background: ${gradientValue(spec)};`;
}

export function gradientTailwind(spec: GradientSpec): string {
  return `bg-[${tailwindValue(gradientValue(spec))}]`;
}

export function formatGradient(spec: GradientSpec, format: GradientFormat): string {
  return format === 'tailwind' ? gradientTailwind(spec) : gradientCss(spec);
}

/** Adds a stop in the middle of the widest gap, in the color of the stop before it. */
export function addStop(stops: readonly GradientStop[]): GradientStop[] {
  if (stops.length >= MAX_STOPS) {
    return [...stops];
  }
  const ordered = sorted(stops);
  let widest = 0;
  let at = 0;
  for (let i = 0; i < ordered.length - 1; i++) {
    const gap = ordered[i + 1].position - ordered[i].position;
    if (gap > widest) {
      widest = gap;
      at = i;
    }
  }
  const before = ordered[at];
  return [...stops, { color: before.color, alpha: before.alpha, position: round(before.position + widest / 2, 0) }];
}
