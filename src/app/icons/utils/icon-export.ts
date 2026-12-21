import { CopyFormat } from '../models/catalog';

/**
 * Code snippets derived from an inline-SVG entry: a React (TSX) component, an Android Vector Drawable and a
 * Flutter `SvgPicture`. The source SVG has already passed the adapter's allowlist, so the parser here only has to
 * understand that subset: path, circle, ellipse, rect, line, polyline, polygon and plain `g` wrappers.
 * Anything it cannot translate faithfully (transforms, opacity, defs, clip paths) returns null for that format
 * and the format is hidden, never exported wrong.
 */

export interface IconExportOptions {
  /** Longest side of the icon in px (React, Flutter) or dp (Android). */
  size: number;
  /** Fixed `#rrggbb` color, or null to inherit (`currentColor` in markup, black in Android and Flutter). */
  color: string | null;
}

export type IconExportId = 'react' | 'android' | 'flutter';

interface SvgNode {
  tag: string;
  attrs: Record<string, string>;
  children: SvgNode[];
}

const SUPPORTED_TAGS = new Set(['svg', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'g']);
const DROPPED_ATTRS = new Set(['class', 'id', 'aria-hidden', 'data-slot', 'width', 'height', 'style', 'role', 'focusable']);
const INHERITED_DEFAULTS: Record<string, string> = {
  fill: '#000000',
  stroke: 'none',
  'stroke-width': '1',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'fill-rule': 'nonzero',
  'fill-opacity': '1',
  'stroke-opacity': '1'
};
const TAG_PATTERN = /<(\/?)([A-Za-z][\w:-]*)((?:\s[^<>]*?)?)\s*(\/?)>/g;
const ATTR_PATTERN = /([\w:-]+)\s*=\s*"([^"]*)"/g;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

class Unsupported extends Error {}

export function parseSvg(svg: string): SvgNode | null {
  const markup = svg.replace(/<!--[\s\S]*?-->/g, '');
  const root: SvgNode = { tag: '#root', attrs: {}, children: [] };
  const stack: SvgNode[] = [root];
  for (const match of markup.matchAll(TAG_PATTERN)) {
    const [, closing, tag, rawAttrs, selfClosing] = match;
    if (!SUPPORTED_TAGS.has(tag)) return null;
    if (closing) {
      if (stack.length < 2 || stack[stack.length - 1].tag !== tag) return null;
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of rawAttrs.matchAll(ATTR_PATTERN)) attrs[attr[1]] = attr[2];
    const node: SvgNode = { tag, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  const svgRoot = root.children[0];
  return stack.length === 1 && root.children.length === 1 && svgRoot.tag === 'svg' ? svgRoot : null;
}

function viewBoxOf(root: SvgNode): { x: number; y: number; width: number; height: number } | null {
  const parts = (root.attrs['viewBox'] ?? '').trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isFinite(part)) || parts[2] <= 0 || parts[3] <= 0) return null;
  return { x: parts[0], y: parts[1], width: parts[2], height: parts[3] };
}

function num(value: number): string {
  return String(Number(value.toFixed(4)));
}

/** Scales the viewBox so its longest side equals `size`. */
function fit(box: { width: number; height: number }, size: number): { width: number; height: number } {
  const scale = size / Math.max(box.width, box.height);
  return { width: Number((box.width * scale).toFixed(2)), height: Number((box.height * scale).toFixed(2)) };
}

function withColor(value: string, color: string | null): string {
  return color && value.toLowerCase() === 'currentcolor' ? color : value;
}

// ---------------------------------------------------------------------------
// Markup (React, Flutter)
// ---------------------------------------------------------------------------

function markupAttrs(node: SvgNode, color: string | null): Array<[string, string]> {
  return Object.entries(node.attrs)
    .filter(([name]) => !DROPPED_ATTRS.has(name) && !(node.tag !== 'svg' && name === 'xmlns'))
    .map(([name, value]) => [name, withColor(value, color)]);
}

/** Compact standalone SVG with the requested size and color applied to the root. */
function serializeSvg(root: SvgNode, options: IconExportOptions): string | null {
  const box = viewBoxOf(root);
  if (!box) return null;
  const { width, height } = fit(box, options.size);
  const write = (node: SvgNode): string => {
    const attrs = node === root
      ? [['xmlns', 'http://www.w3.org/2000/svg'], ['width', String(width)], ['height', String(height)],
        ...markupAttrs(node, options.color).filter(([name]) => name !== 'xmlns')]
      : markupAttrs(node, options.color);
    const open = `<${node.tag}${attrs.map(([name, value]) => ` ${name}="${value}"`).join('')}`;
    return node.children.length === 0 ? `${open}/>` : `${open}>${node.children.map(write).join('')}</${node.tag}>`;
  };
  return write(root);
}

function camelCase(name: string): string {
  return name.replace(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

export function componentName(id: string): string {
  const base = id.split(/[^A-Za-z0-9]+/).filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join('');
  if (!base) return 'Icon';
  return `${/^[0-9]/.test(base) ? 'Icon' : ''}${base}${base.endsWith('Icon') ? '' : 'Icon'}`;
}

function reactNode(node: SvgNode, depth: number, options: IconExportOptions, root: SvgNode, box: { width: number; height: number }): string {
  const pad = '  '.repeat(depth);
  const attrs = markupAttrs(node, options.color).map(([name, value]) => `${camelCase(name)}="${value}"`);
  if (node === root) {
    const { width, height } = fit(box, options.size);
    attrs.splice(1, 0, `width={${width}}`, `height={${height}}`);
    attrs.push('aria-hidden="true"', '{...props}');
    const lines = attrs.map(attr => `${pad}  ${attr}`).join('\n');
    const body = node.children.map(child => reactNode(child, depth + 1, options, root, box)).join('\n');
    return `${pad}<svg\n${lines}\n${pad}>\n${body}\n${pad}</svg>`;
  }
  const open = `${pad}<${node.tag}${attrs.map(attr => ` ${attr}`).join('')}`;
  if (node.children.length === 0) return `${open} />`;
  const body = node.children.map(child => reactNode(child, depth + 1, options, root, box)).join('\n');
  return `${open}>\n${body}\n${pad}</${node.tag}>`;
}

function toReact(root: SvgNode, id: string, options: IconExportOptions): string | null {
  const box = viewBoxOf(root);
  if (!box) return null;
  const body = reactNode(root, 2, options, root, box);
  return [
    "import type { SVGProps } from 'react';",
    '',
    `export function ${componentName(id)}(props: SVGProps<SVGSVGElement>) {`,
    '  return (',
    body,
    '  );',
    '}'
  ].join('\n');
}

function toFlutter(root: SvgNode, options: IconExportOptions): string | null {
  const markup = serializeSvg(root, options);
  const box = viewBoxOf(root);
  if (!markup || !box) return null;
  const { width, height } = fit(box, options.size);
  const tint = options.color
    ? `\n  colorFilter: const ColorFilter.mode(Color(0xFF${options.color.slice(1).toUpperCase()}), BlendMode.srcIn),`
    : '';
  return [
    "import 'package:flutter_svg/flutter_svg.dart';",
    '',
    'SvgPicture.string(',
    `  r'''${markup}''',`,
    `  width: ${width},`,
    `  height: ${height},${tint}`,
    ')'
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Android Vector Drawable
// ---------------------------------------------------------------------------

function numberAttr(node: SvgNode, name: string, fallback = 0): number {
  const raw = node.attrs[name];
  if (raw === undefined) return fallback;
  if (!/^-?\d*\.?\d+(?:e[-+]?\d+)?$/i.test(raw.trim())) throw new Unsupported(`${name}=${raw}`);
  return Number(raw);
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return `M${num(cx - rx)},${num(cy)}a${num(rx)},${num(ry)} 0 1,0 ${num(rx * 2)},0a${num(rx)},${num(ry)} 0 1,0 ${num(-rx * 2)},0z`;
}

function rectPath(node: SvgNode): string {
  const x = numberAttr(node, 'x');
  const y = numberAttr(node, 'y');
  const width = numberAttr(node, 'width');
  const height = numberAttr(node, 'height');
  const hasRx = node.attrs['rx'] !== undefined;
  const hasRy = node.attrs['ry'] !== undefined;
  let rx = hasRx ? numberAttr(node, 'rx') : hasRy ? numberAttr(node, 'ry') : 0;
  let ry = hasRy ? numberAttr(node, 'ry') : rx;
  rx = Math.min(rx, width / 2);
  ry = Math.min(ry, height / 2);
  if (rx <= 0 || ry <= 0) return `M${num(x)},${num(y)}h${num(width)}v${num(height)}h${num(-width)}z`;
  const w = width - 2 * rx;
  const h = height - 2 * ry;
  return `M${num(x + rx)},${num(y)}h${num(w)}a${num(rx)},${num(ry)} 0 0,1 ${num(rx)},${num(ry)}v${num(h)}`
    + `a${num(rx)},${num(ry)} 0 0,1 ${num(-rx)},${num(ry)}h${num(-w)}`
    + `a${num(rx)},${num(ry)} 0 0,1 ${num(-rx)},${num(-ry)}v${num(-h)}a${num(rx)},${num(ry)} 0 0,1 ${num(rx)},${num(-ry)}z`;
}

function pointsPath(node: SvgNode, close: boolean): string {
  const values = (node.attrs['points'] ?? '').trim().split(/[\s,]+/).map(Number);
  if (values.length < 4 || values.length % 2 !== 0 || values.some(value => !Number.isFinite(value))) throw new Unsupported('points');
  let path = `M${num(values[0])},${num(values[1])}`;
  for (let i = 2; i < values.length; i += 2) path += `L${num(values[i])},${num(values[i + 1])}`;
  return close ? `${path}z` : path;
}

function shapePath(node: SvgNode): string {
  switch (node.tag) {
    case 'path': {
      const d = node.attrs['d'];
      if (!d) throw new Unsupported('path without d');
      return d.replace(/\s+/g, ' ').trim();
    }
    case 'circle': {
      const r = numberAttr(node, 'r');
      return ellipsePath(numberAttr(node, 'cx'), numberAttr(node, 'cy'), r, r);
    }
    case 'ellipse':
      return ellipsePath(numberAttr(node, 'cx'), numberAttr(node, 'cy'), numberAttr(node, 'rx'), numberAttr(node, 'ry'));
    case 'rect':
      return rectPath(node);
    case 'line':
      return `M${num(numberAttr(node, 'x1'))},${num(numberAttr(node, 'y1'))}L${num(numberAttr(node, 'x2'))},${num(numberAttr(node, 'y2'))}`;
    case 'polyline':
      return pointsPath(node, false);
    case 'polygon':
      return pointsPath(node, true);
    default:
      throw new Unsupported(node.tag);
  }
}

function androidColor(value: string, color: string | null): string | null {
  if (value === 'none') return null;
  if (color) return color.toUpperCase();
  return HEX_COLOR.test(value) ? value.toUpperCase() : '#000000';
}

function toAndroid(root: SvgNode, options: IconExportOptions): string | null {
  const box = viewBoxOf(root);
  if (!box || box.x !== 0 || box.y !== 0) return null;
  const paths: string[] = [];
  const walk = (node: SvgNode, inherited: Record<string, string>): void => {
    if (node.attrs['transform'] !== undefined || node.attrs['opacity'] !== undefined) throw new Unsupported('transform or opacity');
    const style = { ...inherited };
    for (const name of Object.keys(INHERITED_DEFAULTS)) if (node.attrs[name] !== undefined) style[name] = node.attrs[name];
    if (node.tag === 'svg' || node.tag === 'g') {
      node.children.forEach(child => walk(child, style));
      return;
    }
    const attrs = [`android:pathData="${shapePath(node)}"`];
    const fill = androidColor(style['fill'], options.color);
    const stroke = androidColor(style['stroke'], options.color);
    if (fill) {
      attrs.push(`android:fillColor="${fill}"`);
      if (style['fill-rule'] === 'evenodd') attrs.push('android:fillType="evenOdd"');
      if (style['fill-opacity'] !== '1') attrs.push(`android:fillAlpha="${num(Number(style['fill-opacity']))}"`);
    }
    if (stroke) {
      attrs.push(`android:strokeColor="${stroke}"`, `android:strokeWidth="${num(Number(style['stroke-width']))}"`);
      if (style['stroke-linecap'] !== 'butt') attrs.push(`android:strokeLineCap="${style['stroke-linecap']}"`);
      if (style['stroke-linejoin'] !== 'miter') attrs.push(`android:strokeLineJoin="${style['stroke-linejoin']}"`);
      if (style['stroke-opacity'] !== '1') attrs.push(`android:strokeAlpha="${num(Number(style['stroke-opacity']))}"`);
    }
    if (!fill && !stroke) return;
    paths.push(`  <path\n${attrs.map(attr => `      ${attr}`).join('\n')}/>`);
  };
  try {
    walk(root, INHERITED_DEFAULTS);
  } catch (error) {
    if (error instanceof Unsupported) return null;
    throw error;
  }
  if (paths.length === 0) return null;
  const { width, height } = fit(box, options.size);
  return [
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
    `    android:width="${width}dp"`,
    `    android:height="${height}dp"`,
    `    android:viewportWidth="${num(box.width)}"`,
    `    android:viewportHeight="${num(box.height)}">`,
    ...paths,
    '</vector>'
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/** Generated copy formats for one source SVG. Formats that cannot be produced faithfully are left out. */
export function buildExportFormats(sourceSvg: string, identifier: string, options: IconExportOptions): CopyFormat[] {
  const root = parseSvg(sourceSvg);
  if (!root) return [];
  const results: Array<[IconExportId, string | null]> = [
    ['react', toReact(root, identifier, options)],
    ['android', toAndroid(root, options)],
    ['flutter', toFlutter(root, options)]
  ];
  return results.flatMap(([id, value]) => value === null ? [] : [{
    id,
    action: 'copy' as const,
    label: `ICONS.COPY.${id.toUpperCase()}`,
    value
  }]);
}
