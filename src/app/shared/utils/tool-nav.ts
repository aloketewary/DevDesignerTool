import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

/** The sections whose tools get their own pages and a second-level menu entry. */
export type ToolBase = 'text' | 'json' | 'ai' | 'frontend' | 'devops';

export interface ToolNavItem {
  readonly id: string;
  /** Translation key of the tool name. */
  readonly labelKey: string;
  readonly icon: string;
  readonly link: string;
}

export interface ToolNavGroup {
  /** Translation key of the group caption. */
  readonly labelKey: string;
  readonly tools: readonly ToolNavItem[];
}

export const TOOL_ICONS: Readonly<Record<string, string>> = {
  separator: '@tui.list',
  lines: '@tui.list-ordered',
  base64: '@tui.binary',
  url: '@tui.link',
  uuid: '@tui.fingerprint',
  hash: '@tui.hash',
  jwt: '@tui.key-round',
  time: '@tui.clock',
  cron: '@tui.calendar-clock',
  regex: '@tui.regex',
  sql: '@tui.database',
  curl: '@tui.terminal',
  urlparts: '@tui.globe',
  numbers: '@tui.calculator',
  chmod: '@tui.lock-keyhole',
  tokens: '@tui.coins',
  schema: '@tui.shield-check',
  format: '@tui.braces',
  compare: '@tui.git-compare',
  code: '@tui.code-xml',
  yaml: '@tui.arrow-left-right',
  mock: '@tui.dices',
  openapi: '@tui.file-check',
  prompt: '@tui.sparkles',
  structured: '@tui.file-json',
  mcp: '@tui.plug',
  context: '@tui.gauge',
  window: '@tui.chart-bar-stacked',
  chunks: '@tui.scissors',
  shadow: '@tui.layers',
  radius: '@tui.square-round-corner',
  gradient: '@tui.blend',
  fluid: '@tui.a-large-small',
  grid: '@tui.layout-grid',
  flex: '@tui.columns-3',
  units: '@tui.ruler',
  viewport: '@tui.monitor-smartphone',
  aspect: '@tui.proportions',
  svg: '@tui.pen-tool',
  image: '@tui.image',
  cidr: '@tui.network',
  http: '@tui.book-open-text',
  env: '@tui.file-cog',
  docker: '@tui.container',
};

/** How the sidebar, the drawer and each tool page group their tools. The order here is the order shown. */
const TOOL_GROUPS: Readonly<Record<ToolBase, readonly { readonly labelKey: string; readonly tools: readonly string[] }[]>> = {
  text: [
    { labelKey: 'TEXT.GROUP.TRANSFORM', tools: ['separator', 'lines', 'base64', 'url', 'sql'] },
    { labelKey: 'TEXT.GROUP.GENERATE', tools: ['uuid', 'hash'] },
    { labelKey: 'TEXT.GROUP.INSPECT', tools: ['jwt', 'time', 'cron', 'regex', 'urlparts'] },
    { labelKey: 'TEXT.GROUP.DEV', tools: ['curl', 'numbers', 'chmod'] },
  ],
  json: [
    { labelKey: 'TEXT.GROUP.VIEW', tools: ['format', 'compare', 'schema', 'openapi'] },
    { labelKey: 'TEXT.GROUP.CONVERT', tools: ['yaml', 'code'] },
    { labelKey: 'TEXT.GROUP.GENERATE', tools: ['mock'] },
  ],
  ai: [
    { labelKey: 'TEXT.GROUP.AI', tools: ['prompt', 'structured', 'mcp', 'tokens', 'context', 'window', 'chunks'] },
  ],
  frontend: [
    { labelKey: 'TEXT.GROUP.CSS', tools: ['shadow', 'radius', 'gradient'] },
    { labelKey: 'TEXT.GROUP.LAYOUT', tools: ['grid', 'flex', 'fluid'] },
    { labelKey: 'TEXT.GROUP.UNITS', tools: ['units', 'viewport', 'aspect'] },
    { labelKey: 'TEXT.GROUP.ASSETS', tools: ['svg', 'image'] },
  ],
  devops: [
    { labelKey: 'TEXT.GROUP.NETWORK', tools: ['cidr'] },
    { labelKey: 'TEXT.GROUP.CONFIG', tools: ['docker', 'env'] },
    { labelKey: 'TEXT.GROUP.REFERENCE', tools: ['http'] },
  ],
};

export function isToolBase(value: string): value is ToolBase {
  return value === 'text' || value === 'json' || value === 'ai' || value === 'frontend' || value === 'devops';
}

/** Every tool id of a section, in menu order. */
export function toolIds(base: ToolBase): string[] {
  return TOOL_GROUPS[base].flatMap(group => [...group.tools]);
}

/** The grouped menu entries of a section. Pass `only` to keep a subset of the tools. */
export function toolNavGroups(base: ToolBase, only?: readonly string[]): ToolNavGroup[] {
  return TOOL_GROUPS[base]
    .map(group => ({
      labelKey: group.labelKey,
      tools: group.tools
        .filter(id => !only || only.includes(id))
        .map(id => ({ id, labelKey: `TEXT.TOOL.${id}`, icon: TOOL_ICONS[id], link: `/${base}/${id}` })),
    }))
    .filter(group => group.tools.length > 0);
}

/** A tool page that can be pinned or recalled: where it lives and how to show it. */
export interface ToolRef {
  /** `/text/jwt`. */
  readonly path: string;
  readonly id: string;
  readonly base: ToolBase;
  /** Translation key of the tool name. */
  readonly labelKey: string;
  readonly icon: string;
}

/** `/text/jwt` for `/text/jwt?x=1#top`, or null when the address is not the page of a tool. */
export function toolPathOf(url: string): string | null {
  const [base, id, ...rest] = url.split(/[?#]/)[0].split('/').filter(Boolean);
  return rest.length === 0 && id !== undefined && isToolBase(base) && toolIds(base).includes(id) ? `/${base}/${id}` : null;
}

/** The tool a path points at, or null for anything that is not a tool page. */
export function toolRef(path: string): ToolRef | null {
  const clean = toolPathOf(path);
  if (!clean) {
    return null;
  }
  const [base, id] = clean.split('/').filter(Boolean) as [ToolBase, string];
  return { path: clean, id, base, labelKey: `TEXT.TOOL.${id}`, icon: TOOL_ICONS[id] };
}

/** The menu of each section, as the sidebar and the drawer list it. */
export const TOOL_MENUS: Readonly<Record<string, readonly ToolNavGroup[]>> = {
  json: toolNavGroups('json'),
  text: toolNavGroups('text'),
  ai: toolNavGroups('ai'),
  frontend: toolNavGroups('frontend'),
  devops: toolNavGroups('devops'),
};

/** Sections whose tools are listed straight under the group caption, with no parent item to unfold. */
export const FLAT_MENUS: readonly string[] = ['ai'];

/** First path segment of the current URL ("json" for `/json/format?x=1`), kept up to date on navigation. */
export function injectCurrentSection() {
  const router = inject(Router);
  const sectionOf = (url: string) => url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
  return toSignal(
    router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => sectionOf(router.url))),
    { initialValue: sectionOf(router.url) }
  );
}
