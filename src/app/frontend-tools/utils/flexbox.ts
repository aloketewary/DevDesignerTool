import { lengthCss, tailwindSpacing } from './css-format';

export type FlexDirection = 'row' | 'row-reverse' | 'column' | 'column-reverse';
export type FlexWrap = 'nowrap' | 'wrap' | 'wrap-reverse';
export type FlexJustify = 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'space-evenly';
export type FlexAlign = 'stretch' | 'flex-start' | 'flex-end' | 'center' | 'baseline';
export type FlexContent = 'stretch' | FlexJustify;
export type FlexSelf = 'auto' | FlexAlign;
export type FlexFormat = 'css' | 'tailwind';

export interface FlexItem {
  readonly grow: number;
  readonly shrink: number;
  /** Basis in px, or `null` for `auto`. */
  readonly basis: number | null;
  readonly alignSelf: FlexSelf;
  readonly order: number;
}

export interface FlexSpec {
  readonly direction: FlexDirection;
  readonly wrap: FlexWrap;
  readonly justify: FlexJustify;
  readonly align: FlexAlign;
  readonly alignContent: FlexContent;
  readonly gap: number;
  readonly items: readonly FlexItem[];
}

export const MAX_FLEX_ITEMS = 12;

export const DEFAULT_FLEX_ITEM: FlexItem = { grow: 0, shrink: 1, basis: null, alignSelf: 'auto', order: 0 };

export const DEFAULT_FLEX: FlexSpec = {
  direction: 'row', wrap: 'nowrap', justify: 'flex-start', align: 'stretch', alignContent: 'stretch', gap: 12,
  items: Array.from({ length: 4 }, () => DEFAULT_FLEX_ITEM),
};

/** Align-content has no effect on one line, so it is only written when the items can wrap. */
const usesAlignContent = (spec: FlexSpec): boolean => spec.wrap !== 'nowrap' && spec.alignContent !== 'stretch';

const isDefaultFlex = (item: FlexItem): boolean =>
  item.grow === DEFAULT_FLEX_ITEM.grow && item.shrink === DEFAULT_FLEX_ITEM.shrink && item.basis === null;

/** The container rule. Values that match the CSS default are left out, except `display`. */
export function flexContainerCss(spec: FlexSpec): string {
  const lines = ['display: flex;'];
  if (spec.direction !== 'row') {
    lines.push(`flex-direction: ${spec.direction};`);
  }
  if (spec.wrap !== 'nowrap') {
    lines.push(`flex-wrap: ${spec.wrap};`);
  }
  if (spec.justify !== 'flex-start') {
    lines.push(`justify-content: ${spec.justify};`);
  }
  if (spec.align !== 'stretch') {
    lines.push(`align-items: ${spec.align};`);
  }
  if (usesAlignContent(spec)) {
    lines.push(`align-content: ${spec.alignContent};`);
  }
  if (spec.gap > 0) {
    lines.push(`gap: ${lengthCss(spec.gap)};`);
  }
  return `.container {\n${lines.map(line => `  ${line}`).join('\n')}\n}`;
}

function itemLines(item: FlexItem): string[] {
  const lines: string[] = [];
  if (!isDefaultFlex(item)) {
    lines.push(`flex: ${item.grow} ${item.shrink} ${item.basis === null ? 'auto' : lengthCss(item.basis)};`);
  }
  if (item.alignSelf !== 'auto') {
    lines.push(`align-self: ${item.alignSelf};`);
  }
  if (item.order !== 0) {
    lines.push(`order: ${item.order};`);
  }
  return lines;
}

/** One rule per item that differs from the defaults, named `.item-1`, `.item-2` and so on. */
export function flexItemsCss(spec: FlexSpec): string {
  return spec.items
    .map((item, index) => ({ lines: itemLines(item), index }))
    .filter(entry => entry.lines.length > 0)
    .map(entry => `.item-${entry.index + 1} {\n${entry.lines.map(line => `  ${line}`).join('\n')}\n}`)
    .join('\n\n');
}

export function flexCss(spec: FlexSpec): string {
  return [flexContainerCss(spec), flexItemsCss(spec)].filter(Boolean).join('\n\n');
}

const DIRECTION_CLASS: Readonly<Record<FlexDirection, string>> = {
  row: 'flex-row', 'row-reverse': 'flex-row-reverse', column: 'flex-col', 'column-reverse': 'flex-col-reverse',
};
const JUSTIFY_CLASS: Readonly<Record<FlexJustify, string>> = {
  'flex-start': 'justify-start', 'flex-end': 'justify-end', center: 'justify-center',
  'space-between': 'justify-between', 'space-around': 'justify-around', 'space-evenly': 'justify-evenly',
};
const ALIGN_CLASS: Readonly<Record<FlexAlign, string>> = {
  stretch: 'items-stretch', 'flex-start': 'items-start', 'flex-end': 'items-end', center: 'items-center', baseline: 'items-baseline',
};
const CONTENT_CLASS: Readonly<Record<FlexContent, string>> = {
  stretch: 'content-stretch', 'flex-start': 'content-start', 'flex-end': 'content-end', center: 'content-center',
  'space-between': 'content-between', 'space-around': 'content-around', 'space-evenly': 'content-evenly',
};
const SELF_CLASS: Readonly<Record<FlexAlign, string>> = {
  stretch: 'self-stretch', 'flex-start': 'self-start', 'flex-end': 'self-end', center: 'self-center', baseline: 'self-baseline',
};

export function flexContainerTailwind(spec: FlexSpec): string {
  const classes = ['flex'];
  if (spec.direction !== 'row') {
    classes.push(DIRECTION_CLASS[spec.direction]);
  }
  if (spec.wrap !== 'nowrap') {
    classes.push(spec.wrap === 'wrap' ? 'flex-wrap' : 'flex-wrap-reverse');
  }
  if (spec.justify !== 'flex-start') {
    classes.push(JUSTIFY_CLASS[spec.justify]);
  }
  if (spec.align !== 'stretch') {
    classes.push(ALIGN_CLASS[spec.align]);
  }
  if (usesAlignContent(spec)) {
    classes.push(CONTENT_CLASS[spec.alignContent]);
  }
  if (spec.gap > 0) {
    classes.push(`gap-${tailwindSpacing(spec.gap)}`);
  }
  return classes.join(' ');
}

function itemClasses(item: FlexItem): string[] {
  const classes: string[] = [];
  if (item.grow === 1) {
    classes.push('grow');
  } else if (item.grow !== 0) {
    classes.push(`grow-[${item.grow}]`);
  }
  if (item.shrink === 0) {
    classes.push('shrink-0');
  } else if (item.shrink !== 1) {
    classes.push(`shrink-[${item.shrink}]`);
  }
  if (item.basis !== null) {
    classes.push(`basis-${tailwindSpacing(item.basis)}`);
  }
  if (item.alignSelf !== 'auto') {
    classes.push(SELF_CLASS[item.alignSelf]);
  }
  if (item.order !== 0) {
    classes.push(item.order > 0 && item.order <= 12 ? `order-${item.order}` : `order-[${item.order}]`);
  }
  return classes;
}

/** The container classes on the first line, then one line per item that has any. */
export function flexTailwind(spec: FlexSpec): string {
  const items = spec.items
    .map((item, index) => ({ classes: itemClasses(item), index }))
    .filter(entry => entry.classes.length > 0)
    .map(entry => `Item ${entry.index + 1}: ${entry.classes.join(' ')}`);
  return [`Container: ${flexContainerTailwind(spec)}`, ...items].join('\n');
}

export function formatFlex(spec: FlexSpec, format: FlexFormat): string {
  return format === 'tailwind' ? flexTailwind(spec) : flexCss(spec);
}
