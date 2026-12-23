import { formatCoordinate, minifyPath } from './svg-path';

export interface SvgOptions {
  /** Comments, `<metadata>` and the attributes and namespaces of Inkscape, Illustrator, Sketch and similar editors. */
  readonly removeEditorData: boolean;
  /** `<script>`, `on...` event attributes and `javascript:` links. */
  readonly removeScripts: boolean;
  /** Groups, defs and text elements with nothing inside, and paths with no data. */
  readonly removeEmpty: boolean;
  /** Attributes that only repeat a default, such as `fill-opacity="1"`. */
  readonly removeDefaults: boolean;
  /** `id` attributes that nothing refers to. */
  readonly removeUnusedIds: boolean;
  /** `<title>` and `<desc>`. They give the image its accessible name, so this is off by default. */
  readonly removeTitle: boolean;
  /** `#ffcc00` as `#fc0` and `rgb(255, 204, 0)` as `#fc0`. */
  readonly shortenColors: boolean;
  /** Adds a `viewBox` from `width` and `height` so the image can scale. */
  readonly addViewBox: boolean;
  /** Removes `width` and `height` from the root when there is a `viewBox`, so CSS sets the size. */
  readonly removeSize: boolean;
  /** Decimals kept in coordinates and other numbers, 0 to 8. */
  readonly precision: number;
}

export const DEFAULT_SVG_OPTIONS: SvgOptions = {
  removeEditorData: true, removeScripts: true, removeEmpty: true, removeDefaults: true, removeUnusedIds: false,
  removeTitle: false, shortenColors: true, addViewBox: true, removeSize: false, precision: 3,
};

export type SvgResult =
  | { readonly ok: true; readonly svg: string; readonly before: number; readonly after: number }
  | { readonly ok: false; readonly error: string };

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';

/** Namespaces that only editors write. Their elements and attributes do nothing in a browser. */
const EDITOR_NAMESPACES: readonly string[] = [
  'http://www.inkscape.org/namespaces/inkscape', 'http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd',
  'http://www.bohemiancoding.com/sketch/ns', 'http://ns.adobe.com/AdobeIllustrator/10.0/', 'http://ns.adobe.com/Extensibility/1.0/',
  'http://ns.adobe.com/AdobeSVGViewerExtensions/3.0/', 'http://ns.adobe.com/Variables/1.0/', 'http://ns.adobe.com/Graphs/1.0/',
  'http://ns.adobe.com/SaveForWeb/1.0/', 'http://ns.adobe.com/Flows/1.0/', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  'http://purl.org/dc/elements/1.1/', 'http://creativecommons.org/ns#', 'http://www.figma.com/figma/ns',
];

/** Presentation properties and the value that is the same as leaving them out, when nothing above sets them. */
const DEFAULT_VALUES: Readonly<Record<string, string>> = {
  opacity: '1', 'fill-opacity': '1', 'stroke-opacity': '1', 'stop-opacity': '1', 'fill-rule': 'nonzero', 'clip-rule': 'nonzero',
  'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-miterlimit': '4', 'stroke-dashoffset': '0', 'stroke-dasharray': 'none',
};

/** Properties that children take from their parent. A default value is only redundant when no parent sets them. */
const INHERITED = new Set([
  'fill-opacity', 'stroke-opacity', 'fill-rule', 'clip-rule', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'stroke-dashoffset', 'stroke-dasharray',
]);

const COLOR_ATTRIBUTES = new Set(['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color', 'color']);

/** Attributes made of numbers and units, where rounding is safe. */
const NUMBER_ATTRIBUTES = new Set([
  'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'fx', 'fy', 'dx', 'dy', 'stroke-width',
  'stroke-miterlimit', 'stroke-dashoffset', 'stroke-dasharray', 'opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity', 'offset',
  'points', 'viewBox', 'transform', 'gradientTransform', 'patternTransform', 'stdDeviation', 'font-size',
]);

/** Attributes where `px` is the same as no unit. */
const PX_ATTRIBUTES = new Set(['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'stroke-width', 'font-size']);

const TEXT_ELEMENTS = new Set(['text', 'tspan', 'textPath', 'title', 'desc', 'style', 'script']);
const EMPTY_REMOVABLE = new Set(['g', 'defs', 'text', 'tspan', 'symbol', 'switch']);
const NUMBER_TOKEN = /[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g;

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

function shortHex(hex: string): string {
  const lower = hex.toLowerCase();
  return /^#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3$/.test(lower) ? `#${lower[1]}${lower[3]}${lower[5]}` : lower;
}

/** `#FFCC00` and `rgb(255, 204, 0)` as `#fc0`. Any other value comes back unchanged. */
export function shortenColor(value: string): string {
  const text = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(text)) {
    return shortHex(text);
  }
  if (/^#[0-9a-f]{3}$/i.test(text)) {
    return text.toLowerCase();
  }
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(text);
  if (rgb && [rgb[1], rgb[2], rgb[3]].every(part => Number(part) <= 255)) {
    return shortHex(`#${[rgb[1], rgb[2], rgb[3]].map(part => Number(part).toString(16).padStart(2, '0')).join('')}`);
  }
  return value;
}

function roundNumbers(value: string, precision: number): string {
  return value.replace(NUMBER_TOKEN, token => formatCoordinate(Number(token), precision));
}

function describeParseError(document: Document): string {
  const text = document.getElementsByTagName('parsererror')[0]?.textContent ?? '';
  const line = text.split('\n').map(part => part.trim()).find(part => part && !/^this page contains/i.test(part));
  return line ? `The SVG is not valid XML: ${line}` : 'The SVG is not valid XML.';
}

function elementsOf(root: Element): Element[] {
  return [root, ...Array.from(root.querySelectorAll('*'))];
}

/** Ids that other markup points at: `url(#id)`, `href="#id"`, a `<style>` selector, an ARIA reference or an animation timing. */
function referencedIds(root: Element): Set<string> {
  const found = new Set<string>();
  const addHashes = (text: string) => {
    for (const match of text.matchAll(/#([A-Za-z_][\w:.-]*)/g)) {
      found.add(match[1]);
    }
  };
  for (const element of elementsOf(root)) {
    for (const attribute of Array.from(element.attributes)) {
      addHashes(attribute.value);
      if (attribute.name.startsWith('aria-') || attribute.name === 'for') {
        attribute.value.split(/\s+/).forEach(token => found.add(token));
      }
      if (attribute.name === 'begin' || attribute.name === 'end') {
        for (const match of attribute.value.matchAll(/([A-Za-z_][\w:-]*)\./g)) {
          found.add(match[1]);
        }
      }
    }
    if (element.localName === 'style') {
      addHashes(element.textContent ?? '');
    }
  }
  return found;
}

function hasAncestorSetting(element: Element, property: string): boolean {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent.hasAttribute(property) || new RegExp(`(^|;)\\s*${property}\\s*:`).test(parent.getAttribute('style') ?? '')) {
      return true;
    }
  }
  return false;
}

function stripEditorData(root: Element): void {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  const comments: Node[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    comments.push(node);
  }
  comments.forEach(node => node.parentNode?.removeChild(node));
  for (const element of elementsOf(root)) {
    const foreign = element.closest('foreignObject');
    if (element !== root && !foreign && (element.localName === 'metadata' || (element.namespaceURI !== SVG_NS))) {
      element.remove();
    }
  }
  for (const element of elementsOf(root)) {
    for (const attribute of Array.from(element.attributes)) {
      const editorAttribute = attribute.namespaceURI !== null && EDITOR_NAMESPACES.includes(attribute.namespaceURI);
      const editorDeclaration = attribute.namespaceURI === XMLNS_NS && EDITOR_NAMESPACES.includes(attribute.value);
      if (editorAttribute || editorDeclaration || attribute.name === 'enable-background' || attribute.name === 'data-name') {
        element.removeAttributeNode(attribute);
      }
    }
  }
  for (const name of ['version', 'baseProfile']) {
    root.removeAttribute(name);
  }
  if (!elementsOf(root).some(element => Array.from(element.attributes).some(attribute => attribute.namespaceURI === XLINK_NS))) {
    root.removeAttribute('xmlns:xlink');
  }
}

function stripScripts(root: Element): void {
  elementsOf(root).filter(element => element.localName === 'script').forEach(element => element.remove());
  for (const element of elementsOf(root)) {
    for (const attribute of Array.from(element.attributes)) {
      const dangerousLink = attribute.localName === 'href' && /^\s*javascript:/i.test(attribute.value);
      if (/^on/i.test(attribute.localName) || dangerousLink) {
        element.removeAttributeNode(attribute);
      }
    }
  }
}

const XML_NS = 'http://www.w3.org/XML/1998/namespace';

/** Whitespace matters inside `xml:space="preserve"` and inside HTML in a foreignObject. */
function keepsWhitespace(element: Element): boolean {
  for (let current: Element | null = element; current; current = current.parentElement) {
    if (current.localName === 'foreignObject' || current.getAttributeNS(XML_NS, 'space') === 'preserve') {
      return true;
    }
  }
  return false;
}

function collapseWhitespace(root: Element): void {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    texts.push(node as Text);
  }
  for (const text of texts) {
    const parent = text.parentElement;
    if (!parent || keepsWhitespace(parent)) {
      continue;
    }
    if (parent.localName === 'style') {
      text.data = text.data.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{};:,>])\s*/g, '$1').trim();
    } else if (TEXT_ELEMENTS.has(parent.localName)) {
      continue;
    } else if (!text.data.trim()) {
      text.remove();
    } else {
      text.data = text.data.replace(/\s+/g, ' ').trim();
    }
  }
}

function removeEmptyElements(root: Element): void {
  const candidates = elementsOf(root).reverse();
  for (const element of candidates) {
    if (element === root || element.hasAttribute('id')) {
      continue;
    }
    const empty = element.childNodes.length === 0 || Array.from(element.childNodes).every(node => node.nodeType === Node.TEXT_NODE && !node.textContent?.trim());
    const emptyPath = element.localName === 'path' && !element.getAttribute('d')?.trim();
    if ((EMPTY_REMOVABLE.has(element.localName) && empty) || emptyPath) {
      element.remove();
    }
  }
}

function removeDefaultAttributes(root: Element): void {
  for (const element of elementsOf(root)) {
    for (const [property, value] of Object.entries(DEFAULT_VALUES)) {
      if (element.getAttribute(property)?.trim() === value && !(INHERITED.has(property) && hasAncestorSetting(element, property))) {
        element.removeAttribute(property);
      }
    }
  }
}

function removeUnusedIdAttributes(root: Element): void {
  const used = referencedIds(root);
  for (const element of elementsOf(root)) {
    const id = element.getAttribute('id');
    if (id !== null && !used.has(id)) {
      element.removeAttribute('id');
    }
  }
}

function tidyAttributes(root: Element, options: SvgOptions): void {
  for (const element of elementsOf(root)) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name;
      let value = attribute.value;
      if (name === 'd' && element.localName === 'path') {
        value = minifyPath(value, options.precision) ?? value.trim();
      } else if (NUMBER_ATTRIBUTES.has(name)) {
        value = roundNumbers(PX_ATTRIBUTES.has(name) ? value.replace(/(\d)px\b/g, '$1') : value, options.precision).trim();
      } else if (name === 'style') {
        value = value.replace(/\s*([:;])\s*/g, '$1').trim().replace(/;$/, '');
      }
      if (options.shortenColors && COLOR_ATTRIBUTES.has(name)) {
        value = shortenColor(value);
      }
      if (value !== attribute.value) {
        attribute.value = value;
      }
    }
  }
}

function fixRootSize(root: Element, options: SvgOptions): void {
  const plain = (value: string | null): number | null => {
    const match = value === null ? null : /^\s*(\d*\.?\d+)(px)?\s*$/.exec(value);
    return match ? Number(match[1]) : null;
  };
  if (options.addViewBox && !root.hasAttribute('viewBox')) {
    const width = plain(root.getAttribute('width'));
    const height = plain(root.getAttribute('height'));
    if (width && height) {
      root.setAttribute('viewBox', `0 0 ${formatCoordinate(width, options.precision)} ${formatCoordinate(height, options.precision)}`);
    }
  }
  if (options.removeSize && root.hasAttribute('viewBox')) {
    root.removeAttribute('width');
    root.removeAttribute('height');
  }
  for (const name of ['x', 'y']) {
    if (plain(root.getAttribute(name)) === 0) {
      root.removeAttribute(name);
    }
  }
}

/** Cleans an SVG in the browser: no network, no library. The result renders the same, apart from number rounding. */
export function optimizeSvg(text: string, options: SvgOptions = DEFAULT_SVG_OPTIONS): SvgResult {
  const source = text.trim();
  if (!source) {
    return { ok: false, error: 'Paste an SVG or choose a file.' };
  }
  const document = new DOMParser().parseFromString(source, 'image/svg+xml');
  if (document.getElementsByTagName('parsererror').length > 0) {
    return { ok: false, error: describeParseError(document) };
  }
  const root = document.documentElement;
  if (root.localName !== 'svg' || root.namespaceURI !== SVG_NS) {
    return { ok: false, error: 'The root element must be <svg> in the SVG namespace (xmlns="http://www.w3.org/2000/svg").' };
  }
  const hasStyleSheet = elementsOf(root).some(element => element.localName === 'style');

  if (options.removeEditorData) {
    stripEditorData(root);
  }
  if (options.removeScripts) {
    stripScripts(root);
  }
  if (options.removeTitle) {
    elementsOf(root).filter(element => element.localName === 'title' || element.localName === 'desc').forEach(element => element.remove());
  }
  collapseWhitespace(root);
  if (options.removeDefaults && !hasStyleSheet) {
    removeDefaultAttributes(root);
  }
  if (options.removeEmpty) {
    removeEmptyElements(root);
  }
  if (options.removeUnusedIds) {
    removeUnusedIdAttributes(root);
  }
  tidyAttributes(root, options);
  fixRootSize(root, options);

  const svg = new XMLSerializer().serializeToString(root);
  return { ok: true, svg, before: byteLength(text), after: byteLength(svg) };
}

export const SAMPLE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Inkscape 1.2 -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="24px" height="24px" version="1.1">
  <metadata>
    <title>star</title>
  </metadata>
  <g id="layer1" inkscape:label="Layer 1" fill-opacity="1">
    <path d="M 12.000000 2.000000 L 15.090000 8.260000 L 22.000000 9.270000 L 17.000000 14.140000 L 18.180000 21.020000 L 12.000000 17.770000 L 5.820000 21.020000 L 7.000000 14.140000 L 2.000000 9.270000 L 8.910000 8.260000 Z" fill="#FFCC00" stroke="#996600" stroke-width="1.50000" />
    <g></g>
  </g>
</svg>
`;
