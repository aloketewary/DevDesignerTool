import {
  AdapterResult,
  CatalogEntry,
  CollectionCapabilities,
  CollectionDefinition,
  CollectionSourceAdapter,
  CopyFormat,
  NormalizedCategory,
  RendererKind
} from '../models/catalog';

const MAX_DIAGNOSTICS = 20;
const MAX_SVG_LENGTH = 200_000;

const htmlEscapes: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => htmlEscapes[character]);
}

type PayloadResult =
  | { ok: true; renderer: { kind: RendererKind; value: string }; sourceSvg?: string }
  | { ok: false; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined;
}

// ---------------------------------------------------------------------------
// Inline SVG validation. `SafeSvgPipe` bypasses Angular's sanitizer, so this allowlist is the trust boundary.
// ---------------------------------------------------------------------------

const ALLOWED_SVG_TAGS = new Set([
  'svg', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'g',
  'defs', 'clipPath', 'mask', 'title', 'desc'
]);

/** Returns a failure reason, or null when the markup is a single, allowlisted `<svg>` root with the expected viewBox. */
export function validateInlineSvg(svg: string, viewBox: RegExp): string | null {
  if (svg.length > MAX_SVG_LENGTH) return 'SVG markup is too large';
  // Source files may carry license comments before or inside the root (Lucide, Font Awesome 6).
  const markup = svg.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (markup.includes('<!--') || markup.includes('-->') || /<[!?]/.test(markup)) return 'SVG contains unsupported declarations';
  const root = /^<svg\b([^>]*)>/.exec(markup);
  if (!root || !markup.endsWith('</svg>')) return 'SVG root element is missing';
  const viewBoxValue = /\sviewBox="([^"]*)"/.exec(root[1])?.[1];
  if (viewBoxValue === undefined || !viewBox.test(viewBoxValue)) return 'SVG viewBox does not match the collection';
  let svgRoots = 0;
  for (const tag of markup.matchAll(/<\/?([A-Za-z][\w:-]*)/g)) {
    if (!ALLOWED_SVG_TAGS.has(tag[1])) return `SVG element <${tag[1]}> is not allowed`;
    if (tag[0] === '<svg') svgRoots++;
  }
  if (svgRoots !== 1) return 'SVG must contain exactly one root element';
  if (/\son[a-z]+\s*=|javascript:|\sstyle\s*=|\s(?:xlink:)?href\s*=/i.test(markup)) return 'SVG contains disallowed attributes';
  return null;
}

// ---------------------------------------------------------------------------
// Per-renderer payload and Copy Format derivation
// ---------------------------------------------------------------------------

const LIGATURE_PATTERN = /^[A-Za-z0-9_]+$/;
const FA4_CLASS_PATTERN = /^fa-[a-z0-9-]+$/;
const SVG_IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]+$/;

function ligaturePayload(icon: Record<string, unknown>): PayloadResult {
  const ligature = nonEmptyString(icon['ligature']);
  if (!ligature || !LIGATURE_PATTERN.test(ligature)) return { ok: false, reason: 'invalid ligature' };
  return { ok: true, renderer: { kind: 'ligature', value: ligature } };
}

function fontClassPayload(icon: Record<string, unknown>): PayloadResult {
  const className = nonEmptyString(icon['ligature']);
  if (!className || !FA4_CLASS_PATTERN.test(className)) return { ok: false, reason: 'invalid Font Awesome class' };
  return { ok: true, renderer: { kind: 'font-class', value: className } };
}

function inlineSvgPayloadFor(viewBox: RegExp): (icon: Record<string, unknown>) => PayloadResult {
  return icon => {
    const ligature = nonEmptyString(icon['ligature']);
    if (!ligature || !SVG_IDENTIFIER_PATTERN.test(ligature)) return { ok: false, reason: 'invalid identifier' };
    const svg = icon['svg'];
    if (typeof svg !== 'string') return { ok: false, reason: 'missing SVG markup' };
    const failure = validateInlineSvg(svg, viewBox);
    return failure ? { ok: false, reason: failure } : { ok: true, renderer: { kind: 'inline-svg', value: svg }, sourceSvg: svg };
  };
}

/** Copy Formats a normalized entry supports. SVG download needs both entry SVG and verified collection export rights. */
function createCopyFormats(
  renderer: { kind: RendererKind; value: string },
  ligature: string,
  sourceSvg: string | undefined,
  capabilities: CollectionCapabilities
): CopyFormat[] {
  let html: string;
  switch (renderer.kind) {
    case 'inline-svg':
      html = renderer.value;
      break;
    case 'font-class':
      html = `<i class="fa ${escapeHtml(renderer.value)}" aria-hidden="true"></i>`;
      break;
    case 'ligature':
      html = `<i class="material-icons">${escapeHtml(renderer.value)}</i>`;
      break;
  }
  const formats: CopyFormat[] = [
    { id: 'html', action: 'copy', label: 'ICONS.COPY.HTML', value: html },
    { id: 'name', action: 'copy', label: 'ICONS.COPY.NAME', value: ligature }
  ];
  if (renderer.kind === 'inline-svg' && sourceSvg && capabilities.svgExportAllowed) {
    formats.push({
      id: 'svg',
      action: 'download',
      label: 'ICONS.COPY.SVG',
      value: sourceSvg,
      mimeType: 'image/svg+xml',
      fileName: `${ligature}.svg`
    });
  }
  return formats;
}

// ---------------------------------------------------------------------------
// Adapter factory. All bundled files share a `{ categories: [{ key, name, icons: [...] }] }` envelope,
// but each adapter validates its own payload fields and ignores per-icon fields that are unreliable
// for that source (for example `group_id` in the Font Awesome 4 file).
// ---------------------------------------------------------------------------

interface AdapterConfig {
  id: string;
  format: string;
  rendererKind: RendererKind;
  libraryName: string;
  payload: (icon: Record<string, unknown>) => PayloadResult;
}

function createAdapter(config: AdapterConfig): CollectionSourceAdapter {
  return {
    id: config.id,
    format: config.format,
    rendererKind: config.rendererKind,
    parse: (collection, source, capabilities = { svgExportAllowed: false }) =>
      parseEnvelope(config, collection, source, capabilities)
  };
}

function fail(code: 'unsupported-format' | 'malformed-source' | 'malformed-category' | 'no-valid-entries', message: string): AdapterResult {
  return { ok: false, error: { code, message } };
}

function parseEnvelope(
  config: AdapterConfig,
  collection: CollectionDefinition,
  source: unknown,
  capabilities: CollectionCapabilities
): AdapterResult {
  if (collection.format !== config.format) {
    return fail('unsupported-format', `Adapter ${config.id} does not support format "${collection.format}"`);
  }
  if (!isRecord(source) || !Array.isArray(source['categories'])) {
    return fail('malformed-source', 'Expected an object with a "categories" array');
  }

  const categories: NormalizedCategory[] = [];
  const diagnostics: string[] = [];
  const seenIds = new Set<string>();
  let skipped = 0;
  const skip = (reason: string) => {
    skipped++;
    if (diagnostics.length < MAX_DIAGNOSTICS) diagnostics.push(`${collection.id}: ${reason}`);
  };

  for (const [categoryIndex, rawCategory] of (source['categories'] as unknown[]).entries()) {
    if (!isRecord(rawCategory)) return fail('malformed-category', `Category ${categoryIndex} is not an object`);
    const key = nonEmptyString(rawCategory['key']);
    const name = nonEmptyString(rawCategory['name']);
    const icons = rawCategory['icons'];
    if (!key || !name || !Array.isArray(icons)) {
      return fail('malformed-category', `Category ${categoryIndex} needs string key, string name and an icons array`);
    }

    const entries: CatalogEntry[] = [];
    for (const rawIcon of icons as unknown[]) {
      if (!isRecord(rawIcon)) { skip('icon record is not an object'); continue; }
      const sourceId = nonEmptyString(rawIcon['id']);
      const iconName = nonEmptyString(rawIcon['name']);
      if (!sourceId || !iconName) { skip('icon needs a non-empty id and name'); continue; }
      if (seenIds.has(sourceId)) { skip(`duplicate icon id ${sourceId}`); continue; }
      const payload = config.payload(rawIcon);
      if ('reason' in payload) { skip(`${sourceId}: ${payload.reason}`); continue; }

      seenIds.add(sourceId);
      const ligature = rawIcon['ligature'] as string;
      entries.push({
        id: `${collection.id}:${sourceId}`,
        collectionId: collection.id,
        collectionName: collection.name,
        libraryName: config.libraryName,
        category: key,
        name: iconName,
        ligature,
        renderer: payload.renderer,
        ...(payload.sourceSvg === undefined ? {} : { sourceSvg: payload.sourceSvg }),
        copyFormats: createCopyFormats(payload.renderer, ligature, payload.sourceSvg, capabilities)
      });
    }
    if (entries.length > 0) categories.push({ key, name, entries });
  }

  if (categories.length === 0) return fail('no-valid-entries', 'The source contains no valid icons');
  return { ok: true, categories, skipped, diagnostics };
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

interface InlineSvgProfile {
  libraryName: string;
  /** Root viewBox every icon in the file is expected to use. */
  viewBox: RegExp;
}

const VIEWBOX_24 = /^0 0 24 24$/;
const MATERIAL: InlineSvgProfile = { libraryName: 'Material Icons', viewBox: VIEWBOX_24 };
const FA6: InlineSvgProfile = { libraryName: 'Font Awesome 6', viewBox: /^0 0 \d+ \d+$/ };

const INLINE_SVG_PROFILES: Readonly<Record<string, InlineSvgProfile>> = {
  'material-filled': MATERIAL,
  'material-outlined': MATERIAL,
  'material-round': MATERIAL,
  'material-sharp': MATERIAL,
  mdi: { libraryName: 'Material Design Icons', viewBox: VIEWBOX_24 },
  'fa6-solid': FA6,
  'fa6-regular': FA6,
  'fa6-brands': FA6,
  lucide: { libraryName: 'Lucide', viewBox: VIEWBOX_24 },
  tabler: { libraryName: 'Tabler Icons', viewBox: VIEWBOX_24 },
  heroicons: { libraryName: 'Heroicons', viewBox: VIEWBOX_24 },
  phosphor: { libraryName: 'Phosphor Icons', viewBox: /^0 0 256 256$/ },
  bootstrap: { libraryName: 'Bootstrap Icons', viewBox: /^0 0 16 16$/ }
};

/** Builds an inline-SVG adapter for one collection profile. Exported for tests that need custom profiles. */
export function createInlineSvgAdapter(id: string, libraryName: string, viewBox: RegExp): CollectionSourceAdapter {
  return createAdapter({ id, format: 'svg', rendererKind: 'inline-svg', libraryName, payload: inlineSvgPayloadFor(viewBox) });
}

export const COLLECTION_ADAPTERS: readonly CollectionSourceAdapter[] = [
  ...Object.entries(INLINE_SVG_PROFILES).map(([id, profile]) => createInlineSvgAdapter(id, profile.libraryName, profile.viewBox)),
  createAdapter({
    id: 'fa',
    format: 'fa',
    rendererKind: 'font-class',
    libraryName: 'Font Awesome 4.7',
    payload: fontClassPayload
  }),
  // Legacy aggregate Material font (`icon_data.json`), used while the service still bridges it.
  createAdapter({
    id: 'material',
    format: 'ligature',
    rendererKind: 'ligature',
    libraryName: 'Material Icons',
    payload: ligaturePayload
  })
];

/** Finds the adapter registered for this exact collection ID whose format matches the hint. Unknown means undefined. */
export function getCollectionAdapter(collection: CollectionDefinition): CollectionSourceAdapter | undefined {
  return COLLECTION_ADAPTERS.find(adapter => adapter.id === collection.id && adapter.format === collection.format);
}
