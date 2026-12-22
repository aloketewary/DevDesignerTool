const SVG_NS = 'http://www.w3.org/2000/svg';

/** An `<svg>` with no `xmlns` does not render as an image, so one is added when it is missing. */
export function ensureNamespace(svg: string): string {
  return /^\s*<svg\b[^>]*\sxmlns\s*=/.test(svg) ? svg : svg.replace(/^\s*<svg\b/, `<svg xmlns="${SVG_NS}"`);
}

/** `data:image/svg+xml,...` with only the characters that need it escaped, so it stays readable and short. */
export function svgToDataUri(svg: string): string {
  const quote = svg.includes("'") ? '%22' : "'";
  const encoded = ensureNamespace(svg).trim()
    .replace(/\s{2,}|[\r\n\t]+/g, ' ')
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/</g, '%3C')
    .replace(/>/g, '%3E')
    .replace(/\{/g, '%7B')
    .replace(/\}/g, '%7D')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x00-\x7F]/g, char => encodeURIComponent(char))
    .replace(/"/g, quote);
  return `data:image/svg+xml,${encoded}`;
}

/** Base64 of the UTF-8 bytes of a string. */
export function textToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function svgToBase64Uri(svg: string): string {
  return `data:image/svg+xml;base64,${textToBase64(ensureNamespace(svg).trim())}`;
}

export function svgToCssBackground(svg: string): string {
  return `background-image: url("${svgToDataUri(svg)}");`;
}

/** A name that is safe as a React component: `my-icon` becomes `MyIcon`, and one that starts with a digit gets `Icon` in front. */
export function componentName(text: string): string {
  const name = text.split(/[^A-Za-z0-9]+/).filter(Boolean).map(part => part[0].toUpperCase() + part.slice(1)).join('');
  if (!name) {
    return 'Icon';
  }
  return /^\d/.test(name) ? `Icon${name}` : name;
}

const SPECIAL_ATTRIBUTES: Readonly<Record<string, string>> = {
  class: 'className', for: 'htmlFor', tabindex: 'tabIndex', 'xlink:href': 'xlinkHref', 'xml:space': 'xmlSpace', 'xml:lang': 'xmlLang',
  'xmlns:xlink': 'xmlnsXlink', 'xlink:title': 'xlinkTitle', 'xlink:role': 'xlinkRole', 'xlink:show': 'xlinkShow', 'xlink:type': 'xlinkType',
};

function jsxAttributeName(name: string): string {
  if (SPECIAL_ATTRIBUTES[name]) {
    return SPECIAL_ATTRIBUTES[name];
  }
  if (name.startsWith('aria-') || name.startsWith('data-') || !name.includes('-')) {
    return name;
  }
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

const quote = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** `fill: red; stroke-width: 2` as a React style object body. */
function styleObject(style: string): string {
  const entries = style.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const at = part.indexOf(':');
    const property = part.slice(0, at).trim();
    const key = property.startsWith('--') ? quote(property) : property.replace(/^-ms-/, 'ms-').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    return `${key}: ${quote(part.slice(at + 1).trim())}`;
  });
  return `{{ ${entries.join(', ')} }}`;
}

function jsxAttribute(name: string, value: string): string {
  const key = jsxAttributeName(name);
  if (name === 'style') {
    return `${key}=${styleObject(value)}`;
  }
  return `${key}="${value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`;
}

function jsxText(text: string, parentName: string): string {
  if (parentName === 'style') {
    return `{\`${text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\`}`;
  }
  return text.replace(/[{}<>]/g, char => `{'${char}'}`);
}

const MAX_LINE = 80;

function jsxElement(element: Element, depth: number, rootProps: boolean): string {
  const indent = '  '.repeat(depth);
  const attributes = Array.from(element.attributes).map(attribute => jsxAttribute(attribute.name, attribute.value));
  if (rootProps) {
    attributes.push('{...props}');
  }
  const name = element.localName;
  const single = `${indent}<${name}${attributes.map(item => ` ${item}`).join('')}`;
  const open = single.length > MAX_LINE && attributes.length > 1
    ? `${indent}<${name}\n${attributes.map(item => `${indent}  ${item}`).join('\n')}\n${indent}`
    : single;
  const children = Array.from(element.childNodes).flatMap(node => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      return [jsxElement(node as Element, depth + 1, false)];
    }
    const text = node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE ? (node.textContent ?? '') : '';
    return text.trim() ? [`${indent}  ${jsxText(text.trim(), name)}`] : [];
  });
  return children.length === 0 ? `${open}${open.endsWith('\n' + indent) ? '' : ' '}/>` : `${open}>\n${children.join('\n')}\n${indent}</${name}>`;
}

/** An SVG as a React component that passes its props to the `<svg>`. Returns `null` when the SVG cannot be read. */
export function svgToJsx(svg: string, name: string, typescript: boolean): string | null {
  const document = new DOMParser().parseFromString(svg.trim(), 'image/svg+xml');
  const root = document.documentElement;
  if (document.getElementsByTagName('parsererror').length > 0 || root.localName !== 'svg') {
    return null;
  }
  const body = jsxElement(root, 2, true);
  const signature = typescript ? `props: SVGProps<SVGSVGElement>` : 'props';
  const header = typescript ? "import type { SVGProps } from 'react';\n\n" : '';
  return `${header}export default function ${componentName(name)}(${signature}) {\n  return (\n${body}\n  );\n}`;
}
