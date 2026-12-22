import { inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

/** The two sections whose tools get their own pages and a second-level menu entry. */
export type ToolBase = 'text' | 'json';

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
};

/** How the sidebar, the drawer and each tool page group their tools. The order here is the order shown. */
const TOOL_GROUPS: Readonly<Record<ToolBase, readonly { readonly labelKey: string; readonly tools: readonly string[] }[]>> = {
  text: [
    { labelKey: 'TEXT.GROUP.TRANSFORM', tools: ['separator', 'lines', 'base64', 'url', 'sql'] },
    { labelKey: 'TEXT.GROUP.GENERATE', tools: ['uuid', 'hash'] },
    { labelKey: 'TEXT.GROUP.INSPECT', tools: ['jwt', 'time', 'cron', 'regex', 'urlparts', 'tokens'] },
    { labelKey: 'TEXT.GROUP.DEV', tools: ['curl', 'numbers', 'chmod'] },
  ],
  json: [
    { labelKey: 'TEXT.GROUP.VIEW', tools: ['format', 'compare', 'schema', 'openapi'] },
    { labelKey: 'TEXT.GROUP.CONVERT', tools: ['yaml', 'code'] },
    { labelKey: 'TEXT.GROUP.GENERATE', tools: ['mock'] },
  ],
};

export function isToolBase(value: string): value is ToolBase {
  return value === 'text' || value === 'json';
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

/** First path segment of the current URL ("json" for `/json/format?x=1`), kept up to date on navigation. */
export function injectCurrentSection() {
  const router = inject(Router);
  const sectionOf = (url: string) => url.split(/[?#]/)[0].split('/').filter(Boolean)[0] ?? '';
  return toSignal(
    router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => sectionOf(router.url))),
    { initialValue: sectionOf(router.url) }
  );
}
