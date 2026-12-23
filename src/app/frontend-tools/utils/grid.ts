import { lengthCss, tailwindSpacing, tailwindValue } from './css-format';

export type TrackUnit = 'fr' | 'px' | '%' | 'auto' | 'min-content' | 'max-content';
export type GridMode = 'fixed' | 'responsive';
export type GridFill = 'auto-fit' | 'auto-fill';
export type GridAlign = 'stretch' | 'start' | 'end' | 'center';
export type GridFormat = 'css' | 'tailwind';

export interface Track {
  /** Ignored for `auto`, `min-content` and `max-content`. */
  readonly size: number;
  readonly unit: TrackUnit;
}

/** Where an item sits. A start of 0 means automatic placement. Spans are at least 1. */
export interface GridItem {
  readonly colStart: number;
  readonly colSpan: number;
  readonly rowStart: number;
  readonly rowSpan: number;
}

export interface GridSpec {
  readonly mode: GridMode;
  readonly columns: readonly Track[];
  readonly rows: readonly Track[];
  /** Smallest column width in px for `responsive` mode. */
  readonly minWidth: number;
  readonly fill: GridFill;
  readonly columnGap: number;
  readonly rowGap: number;
  readonly justifyItems: GridAlign;
  readonly alignItems: GridAlign;
  readonly items: readonly GridItem[];
}

export const MAX_GRID_ITEMS = 12;
export const MAX_TRACKS = 12;

export const AUTO_ITEM: GridItem = { colStart: 0, colSpan: 1, rowStart: 0, rowSpan: 1 };

const fr = (size = 1): Track => ({ size, unit: 'fr' });

export const DEFAULT_GRID: GridSpec = {
  mode: 'fixed', columns: [fr(), fr(), fr()], rows: [], minWidth: 200, fill: 'auto-fit', columnGap: 12, rowGap: 12,
  justifyItems: 'stretch', alignItems: 'stretch', items: Array.from({ length: 6 }, () => AUTO_ITEM),
};

export interface GridPreset {
  readonly id: string;
  readonly label: string;
  /** Track text for the columns and rows fields. */
  readonly columns: string;
  readonly rows: string;
  readonly items: readonly GridItem[];
}

const place = (colStart: number, colSpan: number, rowStart: number, rowSpan: number): GridItem => ({ colStart, colSpan, rowStart, rowSpan });

export const GRID_PRESETS: readonly GridPreset[] = [
  { id: 'cols3', label: '3 columns', columns: 'repeat(3, 1fr)', rows: '', items: Array.from({ length: 6 }, () => AUTO_ITEM) },
  { id: 'sidebar', label: 'Sidebar', columns: '240px 1fr', rows: 'auto 1fr', items: [place(1, 2, 1, 1), place(1, 1, 2, 1), place(2, 1, 2, 1)] },
  { id: 'holy', label: 'Holy grail', columns: '200px 1fr 200px', rows: 'auto 1fr auto', items: [place(1, 3, 1, 1), place(1, 1, 2, 1), place(2, 1, 2, 1), place(3, 1, 2, 1), place(1, 3, 3, 1)] },
  { id: 'bento', label: 'Bento', columns: 'repeat(4, 1fr)', rows: 'repeat(3, 1fr)', items: [place(1, 2, 1, 2), place(3, 2, 1, 1), place(3, 1, 2, 1), place(4, 1, 2, 2), place(1, 1, 3, 1), place(2, 2, 3, 1)] },
  { id: 'twelve', label: '12 columns', columns: 'repeat(12, 1fr)', rows: '', items: [place(1, 8, 0, 1), place(9, 4, 0, 1), place(1, 4, 0, 1), place(5, 4, 0, 1), place(9, 4, 0, 1)] },
];

const UNIT_PATTERN = /^(\d*\.?\d+)(fr|px|%)$/;
const KEYWORDS: readonly TrackUnit[] = ['auto', 'min-content', 'max-content'];

function parseOne(token: string): Track | null {
  if ((KEYWORDS as readonly string[]).includes(token)) {
    return { size: 0, unit: token as TrackUnit };
  }
  const match = UNIT_PATTERN.exec(token);
  return match && Number(match[1]) > 0 ? { size: Number(match[1]), unit: match[2] as TrackUnit } : null;
}

/** Splits on spaces, keeping `repeat(3, 1fr)` whole. */
function tokens(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text.trim()) {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (/\s/.test(char) && depth === 0) {
      if (current) {
        out.push(current);
      }
      current = '';
    } else {
      current += char;
    }
  }
  return current ? [...out, current] : out;
}

/**
 * Reads a track list such as `240px 1fr` or `repeat(3, 1fr) auto`. Returns `null` for anything else,
 * including `minmax()`, `fit-content()` and named lines. An empty text is an empty list.
 */
export function parseTracks(text: string): Track[] | null {
  const tracks: Track[] = [];
  for (const token of tokens(text)) {
    const repeat = /^repeat\(\s*(\d+)\s*,\s*([^()\s,]+)\s*\)$/.exec(token);
    const unit = repeat ? parseOne(repeat[2]) : parseOne(token);
    const count = repeat ? Number(repeat[1]) : 1;
    if (!unit || count < 1 || count > MAX_TRACKS) {
      return null;
    }
    tracks.push(...Array.from({ length: count }, () => unit));
  }
  return tracks.length <= MAX_TRACKS ? tracks : null;
}

export function trackValue(track: Track): string {
  return KEYWORDS.includes(track.unit) ? track.unit : `${track.size}${track.unit}`;
}

/** A track list as CSS. A run of equal tracks becomes `repeat(n, size)`. */
export function tracksValue(tracks: readonly Track[]): string {
  const parts: string[] = [];
  for (let i = 0; i < tracks.length; ) {
    const value = trackValue(tracks[i]);
    let end = i + 1;
    while (end < tracks.length && trackValue(tracks[end]) === value) {
      end++;
    }
    parts.push(end - i > 1 ? `repeat(${end - i}, ${value})` : value);
    i = end;
  }
  return parts.join(' ');
}

/** The value of `grid-template-columns`. */
export function columnsValue(spec: GridSpec): string {
  return spec.mode === 'responsive' ? `repeat(${spec.fill}, minmax(${lengthCss(spec.minWidth)}, 1fr))` : tracksValue(spec.columns);
}

function gapLine(spec: GridSpec): string | null {
  if (spec.columnGap === 0 && spec.rowGap === 0) {
    return null;
  }
  return spec.columnGap === spec.rowGap
    ? `gap: ${lengthCss(spec.rowGap)};`
    : `gap: ${lengthCss(spec.rowGap)} ${lengthCss(spec.columnGap)};`;
}

export function gridContainerCss(spec: GridSpec): string {
  const lines = ['display: grid;'];
  const columns = columnsValue(spec);
  if (columns) {
    lines.push(`grid-template-columns: ${columns};`);
  }
  if (spec.mode === 'fixed' && spec.rows.length > 0) {
    lines.push(`grid-template-rows: ${tracksValue(spec.rows)};`);
  }
  const gap = gapLine(spec);
  if (gap) {
    lines.push(gap);
  }
  if (spec.justifyItems !== 'stretch') {
    lines.push(`justify-items: ${spec.justifyItems};`);
  }
  if (spec.alignItems !== 'stretch') {
    lines.push(`align-items: ${spec.alignItems};`);
  }
  return `.container {\n${lines.map(line => `  ${line}`).join('\n')}\n}`;
}

/** `2 / span 3`, `span 2`, `2`, or `null` for automatic placement of a single cell. */
export function placementValue(start: number, span: number): string | null {
  if (start > 0) {
    return span > 1 ? `${start} / span ${span}` : `${start}`;
  }
  return span > 1 ? `span ${span}` : null;
}

export function gridItemsCss(spec: GridSpec): string {
  return spec.items
    .map((item, index) => {
      const column = placementValue(item.colStart, item.colSpan);
      const row = placementValue(item.rowStart, item.rowSpan);
      const lines = [column ? `grid-column: ${column};` : '', row ? `grid-row: ${row};` : ''].filter(Boolean);
      return { lines, index };
    })
    .filter(entry => entry.lines.length > 0)
    .map(entry => `.item-${entry.index + 1} {\n${entry.lines.map(line => `  ${line}`).join('\n')}\n}`)
    .join('\n\n');
}

export function gridCss(spec: GridSpec): string {
  return [gridContainerCss(spec), gridItemsCss(spec)].filter(Boolean).join('\n\n');
}

const equalFr = (tracks: readonly Track[]): boolean =>
  tracks.length > 0 && tracks.every(track => track.unit === 'fr' && track.size === 1);

/** `grid-cols-3` for equal columns, `grid-cols-[240px_1fr]` otherwise. */
function templateClass(prefix: 'cols' | 'rows', tracks: readonly Track[], max: number): string {
  if (equalFr(tracks) && tracks.length <= max) {
    return `grid-${prefix}-${tracks.length}`;
  }
  return `grid-${prefix}-[${tailwindValue(tracksValue(tracks))}]`;
}

export function gridContainerTailwind(spec: GridSpec): string {
  const classes = ['grid'];
  if (spec.mode === 'responsive') {
    classes.push(`grid-cols-[${tailwindValue(columnsValue(spec))}]`);
  } else if (spec.columns.length > 0) {
    classes.push(templateClass('cols', spec.columns, 12));
  }
  if (spec.mode === 'fixed' && spec.rows.length > 0) {
    classes.push(templateClass('rows', spec.rows, 6));
  }
  if (spec.columnGap === spec.rowGap) {
    if (spec.rowGap > 0) {
      classes.push(`gap-${tailwindSpacing(spec.rowGap)}`);
    }
  } else {
    if (spec.columnGap > 0) {
      classes.push(`gap-x-${tailwindSpacing(spec.columnGap)}`);
    }
    if (spec.rowGap > 0) {
      classes.push(`gap-y-${tailwindSpacing(spec.rowGap)}`);
    }
  }
  if (spec.justifyItems !== 'stretch') {
    classes.push(`justify-items-${spec.justifyItems}`);
  }
  if (spec.alignItems !== 'stretch') {
    classes.push(`items-${spec.alignItems}`);
  }
  return classes.join(' ');
}

function axisClasses(prefix: 'col' | 'row', start: number, span: number): string[] {
  const classes: string[] = [];
  if (start > 0) {
    classes.push(`${prefix}-start-${start}`);
  }
  if (span > 1) {
    classes.push(`${prefix}-span-${span}`);
  }
  return classes;
}

export function gridTailwind(spec: GridSpec): string {
  const items = spec.items
    .map((item, index) => ({ classes: [...axisClasses('col', item.colStart, item.colSpan), ...axisClasses('row', item.rowStart, item.rowSpan)], index }))
    .filter(entry => entry.classes.length > 0)
    .map(entry => `Item ${entry.index + 1}: ${entry.classes.join(' ')}`);
  return [`Container: ${gridContainerTailwind(spec)}`, ...items].join('\n');
}

export function formatGrid(spec: GridSpec, format: GridFormat): string {
  return format === 'tailwind' ? gridTailwind(spec) : gridCss(spec);
}
