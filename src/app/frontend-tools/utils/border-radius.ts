import { clamp, lengthCss, tailwindValue } from './css-format';

export type RadiusUnit = 'px' | '%';
export type RadiusAxis = 'h' | 'v';
export type RadiusFormat = 'css' | 'tailwind';

/** The horizontal and vertical radius of one corner. Equal values make a circular corner. */
export interface Corner {
  readonly h: number;
  readonly v: number;
}

/** Top left, top right, bottom right, bottom left: the order CSS reads them in. */
export type Corners = readonly [Corner, Corner, Corner, Corner];

export const RADIUS_MAX: Readonly<Record<RadiusUnit, number>> = { px: 200, '%': 100 };

export const CORNER_NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'] as const;

export interface RadiusPreset {
  readonly id: string;
  readonly label: string;
  readonly unit: RadiusUnit;
  readonly corners: Corners;
}

const same = (h: number, v = h): Corner => ({ h, v });
const all = (corner: Corner): Corners => [corner, corner, corner, corner];

export const RADIUS_PRESETS: readonly RadiusPreset[] = [
  { id: 'square', label: 'Square', unit: 'px', corners: all(same(0)) },
  { id: 'soft', label: 'Soft', unit: 'px', corners: all(same(12)) },
  { id: 'pill', label: 'Pill', unit: 'px', corners: all(same(200)) },
  { id: 'circle', label: 'Circle', unit: '%', corners: all(same(50)) },
  { id: 'leaf', label: 'Leaf', unit: 'px', corners: [same(0), same(80), same(0), same(80)] },
  { id: 'blob', label: 'Blob', unit: '%', corners: [same(30, 30), same(70, 30), same(70, 70), same(30, 70)] },
];

/**
 * Sets one radius. With `linkCorners` every corner gets the value, with `linkAxes` the other axis of the
 * corner gets it too, so the corner stays circular.
 */
export function setCorner(
  corners: Corners, index: number, axis: RadiusAxis, value: number, linkCorners: boolean, linkAxes: boolean, unit: RadiusUnit,
): Corners {
  const safe = clamp(Math.round(value), 0, RADIUS_MAX[unit]);
  const other: RadiusAxis = axis === 'h' ? 'v' : 'h';
  return corners.map((corner, at) => {
    if (!linkCorners && at !== index) {
      return corner;
    }
    return { ...corner, [axis]: safe, ...(linkAxes ? { [other]: safe } : {}) };
  }) as unknown as Corners;
}

/** CSS box shorthand for four values: collapses to 1, 2 or 3 values when sides repeat. */
function boxShorthand(values: readonly number[], unit: RadiusUnit): string {
  const [a, b, c, d] = values;
  let used: number[] = [a, b, c, d];
  if (a === b && b === c && c === d) {
    used = [a];
  } else if (a === c && b === d) {
    used = [a, b];
  } else if (b === d) {
    used = [a, b, c];
  }
  return used.map(value => lengthCss(value, unit)).join(' ');
}

/** The value of `border-radius`. A `/` part appears only when some corner is elliptical. */
export function radiusValue(corners: Corners, unit: RadiusUnit): string {
  const horizontal = corners.map(corner => corner.h);
  const vertical = corners.map(corner => corner.v);
  const first = boxShorthand(horizontal, unit);
  return horizontal.every((value, at) => value === vertical[at]) ? first : `${first} / ${boxShorthand(vertical, unit)}`;
}

export function radiusCss(corners: Corners, unit: RadiusUnit): string {
  return `border-radius: ${radiusValue(corners, unit)};`;
}

export function radiusTailwind(corners: Corners, unit: RadiusUnit): string {
  return `rounded-[${tailwindValue(radiusValue(corners, unit))}]`;
}

export function formatRadius(corners: Corners, unit: RadiusUnit, format: RadiusFormat): string {
  return format === 'tailwind' ? radiusTailwind(corners, unit) : radiusCss(corners, unit);
}

/** Switching unit keeps the numbers, clamped to the new range, because px and % depend on the box size. */
export function fitUnit(corners: Corners, unit: RadiusUnit): Corners {
  return corners.map(corner => ({ h: clamp(corner.h, 0, RADIUS_MAX[unit]), v: clamp(corner.v, 0, RADIUS_MAX[unit]) })) as unknown as Corners;
}
