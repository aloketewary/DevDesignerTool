import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { catchError, of } from 'rxjs';
import { parseColor } from '../colors/utils/color-tools';
import { fontId } from '../fonts/font-id';
import { FontsData } from '../fonts/models/fonts-data';
import { MainTabs } from '../shared/model/main-tabs';
import { sectionOf } from '../shared/services/recent-sections.service';
import { ThemeService } from '../shared/services/theme.service';
import { PasteHintService } from '../shared/services/paste-hint.service';
import { ToolInputService } from '../shared/services/tool-input.service';
import { ToolShortcutsService } from '../shared/services/tool-shortcuts.service';
import { UiService } from '../shared/services/ui.service';
import { sectionIcon } from '../shared/utils/section-icons';
import type { Detection } from '../shared/utils/detect-input';
import { ToolRef, toolRef } from '../shared/utils/tool-nav';
import { rankMatches } from './search-ranking';
import { IconSearchIndex, SearchGroup, SearchResult, SearchScope } from './search.model';

export interface Destination {
  readonly id: string;
  readonly labelKey: string;
  readonly url: string;
  readonly icon: string;
  readonly section: string;
  readonly keywords: string;
}

/** Pages inside a section that are worth jumping to directly. Main sections come from `main_tabs.json`. */
/** Pages inside a section, for search. Exported for the spec that checks every tool has one. */
export const SUB_DESTINATIONS: readonly Destination[] = [
  { id: 'colors-inspector', labelKey: 'SEARCH.DEST.INSPECTOR', url: '/colors/inspector', icon: '@tui.pipette', section: 'colors', keywords: 'color picker hex rgb hsl oklch' },
  { id: 'colors-contrast', labelKey: 'SEARCH.DEST.CONTRAST', url: '/colors/contrast', icon: '@tui.contrast', section: 'colors', keywords: 'wcag accessibility ratio apca' },
  { id: 'colors-vision', labelKey: 'SEARCH.DEST.VISION', url: '/colors/vision', icon: '@tui.eye', section: 'colors', keywords: 'color blind blindness colorblind protanopia deuteranopia tritanopia achromatopsia simulator accessibility daltonism red green vision deficiency' },
  { id: 'colors-generator', labelKey: 'SEARCH.DEST.GENERATOR', url: '/colors/generator', icon: '@tui.wand-sparkles', section: 'colors', keywords: 'scale shades tints random brand' },
  { id: 'colors-material', labelKey: 'SEARCH.DEST.MATERIAL', url: '/colors/material', icon: '@tui.swatch-book', section: 'colors', keywords: 'google palettes' },
  { id: 'json-format', labelKey: 'SEARCH.DEST.JSON_FORMAT', url: '/json/format', icon: '@tui.braces', section: 'json', keywords: 'prettify minify beautify' },
  { id: 'json-compare', labelKey: 'SEARCH.DEST.JSON_COMPARE', url: '/json/compare', icon: '@tui.git-compare', section: 'json', keywords: 'diff' },
  { id: 'json-yaml', labelKey: 'SEARCH.DEST.JSON_YAML', url: '/json/yaml', icon: '@tui.braces', section: 'json', keywords: 'yml convert kubernetes k8s config openapi' },
  { id: 'json-schema', labelKey: 'SEARCH.DEST.JSON_SCHEMA', url: '/json/schema', icon: '@tui.braces', section: 'json', keywords: 'validate validator ajv schema check' },
  { id: 'json-openapi', labelKey: 'SEARCH.DEST.JSON_OPENAPI', url: '/json/openapi', icon: '@tui.braces', section: 'json', keywords: 'swagger openapi oas validate validator request response body endpoint contract api spec yaml' },
  { id: 'json-mock', labelKey: 'SEARCH.DEST.JSON_MOCK', url: '/json/mock', icon: '@tui.braces', section: 'json', keywords: 'fake dummy sample test data faker generator random records users json schema' },
  { id: 'json-code', labelKey: 'SEARCH.DEST.JSON_CODE', url: '/json/code', icon: '@tui.braces', section: 'json', keywords: 'typescript zod java kotlin swift rust csharp dotnet go dart flutter python pydantic php json schema interface record struct dataclass types model generate' },
  { id: 'text-separator', labelKey: 'SEARCH.DEST.SEPARATOR', url: '/text/separator', icon: '@tui.text', section: 'text', keywords: 'list join split comma delimiter quotes dedupe' },
  { id: 'text-lines', labelKey: 'SEARCH.DEST.LINES', url: '/text/lines', icon: '@tui.text', section: 'text', keywords: 'sort unique dedupe trim reverse number lines' },
  { id: 'text-url', labelKey: 'SEARCH.DEST.URL', url: '/text/url', icon: '@tui.text', section: 'text', keywords: 'encode decode percent escape uri component' },
  { id: 'text-time', labelKey: 'SEARCH.DEST.TIME', url: '/text/time', icon: '@tui.text', section: 'text', keywords: 'unix epoch date iso utc milliseconds seconds' },
  { id: 'text-base64', labelKey: 'SEARCH.DEST.BASE64', url: '/text/base64', icon: '@tui.text', section: 'text', keywords: 'encode decode' },
  { id: 'text-hash', labelKey: 'SEARCH.DEST.HASH', url: '/text/hash', icon: '@tui.text', section: 'text', keywords: 'sha256 sha512 sha1 hmac checksum digest' },
  { id: 'text-uuid', labelKey: 'SEARCH.DEST.UUID', url: '/text/uuid', icon: '@tui.text', section: 'text', keywords: 'guid random id' },
  { id: 'text-jwt', labelKey: 'SEARCH.DEST.JWT', url: '/text/jwt', icon: '@tui.text', section: 'text', keywords: 'token decode' },
  { id: 'text-regex', labelKey: 'SEARCH.DEST.REGEX', url: '/text/regex', icon: '@tui.text', section: 'text', keywords: 'regexp regular expression match pattern replace test' },
  { id: 'text-sql', labelKey: 'SEARCH.DEST.SQL', url: '/text/sql', icon: '@tui.text', section: 'text', keywords: 'format beautify pretty query minify' },
  { id: 'text-curl', labelKey: 'SEARCH.DEST.CURL', url: '/text/curl', icon: '@tui.text', section: 'text', keywords: 'fetch axios requests http request convert' },
  { id: 'text-urlparts', labelKey: 'SEARCH.DEST.URLPARTS', url: '/text/urlparts', icon: '@tui.text', section: 'text', keywords: 'url parse query string params host path' },
  { id: 'text-numbers', labelKey: 'SEARCH.DEST.NUMBERS', url: '/text/numbers', icon: '@tui.text', section: 'text', keywords: 'hex binary octal decimal base convert bits bytes' },
  { id: 'ai-prompt', labelKey: 'SEARCH.DEST.PROMPT', url: '/ai/prompt', icon: '@tui.sparkles', section: 'ai', keywords: 'ai prompt builder chatgpt claude copilot assistant request' },
  { id: 'ai-structured', labelKey: 'SEARCH.DEST.STRUCTURED', url: '/ai/structured', icon: '@tui.file-json', section: 'ai', keywords: 'structured output json schema function calling tool use response format openai anthropic gemini validate reply' },
  { id: 'ai-context', labelKey: 'SEARCH.DEST.CONTEXT', url: '/ai/context', icon: '@tui.gauge', section: 'ai', keywords: 'context window limit fit tokens room reply max length gpt claude gemini' },
  { id: 'ai-mcp', labelKey: 'SEARCH.DEST.MCP', url: '/ai/mcp', icon: '@tui.plug', section: 'ai', keywords: 'mcp model context protocol tool schema builder function calling declaration openai anthropic claude gemini inputschema input_schema parameters server tools' },
  { id: 'ai-window', labelKey: 'SEARCH.DEST.WINDOW', url: '/ai/window', icon: '@tui.chart-bar-stacked', section: 'ai', keywords: 'context window visualizer stacked bar system prompt rag chunks tool definitions chat history limit truncation pricing tier long prompt gpt claude gemini' },
  { id: 'ai-chunks', labelKey: 'SEARCH.DEST.CHUNKS', url: '/ai/chunks', icon: '@tui.scissors', section: 'ai', keywords: 'rag chunking chunk size overlap splitter text splitter langchain retrieval embeddings vector split document characters words tokens' },
  { id: 'ai-tokens', labelKey: 'SEARCH.DEST.TOKENS', url: '/ai/tokens', icon: '@tui.coins', section: 'ai', keywords: 'token count counter tokenizer cost price pricing estimate openai gpt claude anthropic gemini llm prompt context window api budget' },
  { id: 'frontend-shadow', labelKey: 'SEARCH.DEST.SHADOW', url: '/frontend/shadow', icon: '@tui.layers', section: 'frontend', keywords: 'css box shadow drop elevation glow inset layered tailwind' },
  { id: 'frontend-radius', labelKey: 'SEARCH.DEST.RADIUS', url: '/frontend/radius', icon: '@tui.square-round-corner', section: 'frontend', keywords: 'css border radius rounded corners pill circle blob elliptical tailwind' },
  { id: 'frontend-gradient', labelKey: 'SEARCH.DEST.GRADIENT', url: '/frontend/gradient', icon: '@tui.blend', section: 'frontend', keywords: 'css gradient linear radial conic color stops oklch background tailwind' },
  { id: 'frontend-fluid', labelKey: 'SEARCH.DEST.FLUID', url: '/frontend/fluid', icon: '@tui.a-large-small', section: 'frontend', keywords: 'css clamp fluid typography responsive font size scale vw rem utopia' },
  { id: 'frontend-grid', labelKey: 'SEARCH.DEST.GRID', url: '/frontend/grid', icon: '@tui.layout-grid', section: 'frontend', keywords: 'css grid layout columns rows template areas gap span auto-fit minmax responsive tailwind' },
  { id: 'frontend-flex', labelKey: 'SEARCH.DEST.FLEX', url: '/frontend/flex', icon: '@tui.columns-3', section: 'frontend', keywords: 'css flexbox flex layout justify align items wrap direction grow shrink basis gap tailwind' },
  { id: 'frontend-units', labelKey: 'SEARCH.DEST.UNITS', url: '/frontend/units', icon: '@tui.ruler', section: 'frontend', keywords: 'px rem em pt percent convert pixels root font size base 16 css converter' },
  { id: 'frontend-viewport', labelKey: 'SEARCH.DEST.VIEWPORT', url: '/frontend/viewport', icon: '@tui.monitor-smartphone', section: 'frontend', keywords: 'vw vh vmin vmax dvh viewport units dpi ppi pixel density dpr retina android ios print resolution a4 300' },
  { id: 'frontend-aspect', labelKey: 'SEARCH.DEST.ASPECT', url: '/frontend/aspect', icon: '@tui.proportions', section: 'frontend', keywords: 'aspect ratio 16:9 4:3 1:1 resize scale width height video image css aspect-ratio padding hack' },
  { id: 'frontend-svg', labelKey: 'SEARCH.DEST.SVG', url: '/frontend/svg', icon: '@tui.pen-tool', section: 'frontend', keywords: 'svg optimizer minifier minify svgo compress data uri jsx react component css background inline encode preview icon' },
  { id: 'devops-cidr', labelKey: 'SEARCH.DEST.CIDR', url: '/devops/cidr', icon: '@tui.network', section: 'devops', keywords: 'cidr subnet calculator ip ipv4 ipv6 netmask mask wildcard broadcast network address usable hosts range prefix slash vlsm split networking' },
  { id: 'devops-docker', labelKey: 'SEARCH.DEST.DOCKER', url: '/devops/docker', icon: '@tui.container', section: 'devops', keywords: 'docker run compose docker-compose yml yaml convert container ports volumes environment restart network healthcheck composerize' },
  { id: 'devops-env', labelKey: 'SEARCH.DEST.ENV', url: '/devops/env', icon: '@tui.file-cog', section: 'devops', keywords: 'env dotenv .env environment variables example sort format diff compare missing keys config secrets docker' },
  { id: 'devops-http', labelKey: 'SEARCH.DEST.HTTP', url: '/devops/http', icon: '@tui.book-open-text', section: 'devops', keywords: 'http status code header reference 404 500 301 302 401 403 429 502 503 cors cache-control content-type etag redirect error rest api' },
  { id: 'frontend-image', labelKey: 'SEARCH.DEST.IMAGE', url: '/frontend/image', icon: '@tui.image', section: 'frontend', keywords: 'image base64 data uri encode decode png jpeg jpg gif webp img inline css background convert' },
  { id: 'text-chmod', labelKey: 'SEARCH.DEST.CHMOD', url: '/text/chmod', icon: '@tui.text', section: 'text', keywords: 'permissions unix file mode umask rwx octal' },
  { id: 'text-cron', labelKey: 'SEARCH.DEST.CRON', url: '/text/cron', icon: '@tui.text', section: 'text', keywords: 'crontab schedule job timer' },
];

/** Results shown per group while searching everything, and when a single screen is the scope. */
const LIMIT_ALL = 5;
const LIMIT_SCOPED = 30;
const NAMED_COLOR = /^[a-z]+$/i;
const BARE_HEX = /^[0-9a-f]{3,8}$/i;
const COLOR_FUNCTION = /^(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\(.+\)$/i;

/**
 * Search shared by the Cmd/Ctrl+K overlay and the Dashboard box. The overlay starts scoped to the
 * screen it was opened from. The icon index and font list load the first time `warm()` is called.
 */
@Injectable({ providedIn: 'root' })
export class GlobalSearchService {
  private readonly ui = inject(UiService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly theme = inject(ThemeService);
  private readonly shortcuts = inject(ToolShortcutsService);
  private readonly toolInput = inject(ToolInputService);
  private readonly pasteHints = inject(PasteHintService);

  readonly isOpen = signal(false);
  readonly scope = signal<SearchScope>('all');
  readonly query = signal('');
  /** The text last pasted into the field, as the clipboard held it. The field itself flattens line breaks. */
  readonly pasted = signal('');
  private readonly pastedDetections = signal<readonly Detection[]>([]);

  private readonly wanted = signal(false);
  private readonly tabs = toSignal(
    this.ui.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );
  private readonly fonts = rxResource({
    params: () => this.wanted() || undefined,
    stream: () => this.ui.getFontsData(),
    defaultValue: [] as FontsData[]
  });
  private readonly iconIndex = rxResource({
    params: () => this.wanted() || undefined,
    stream: () => this.ui.getIconSearchIndex(),
    defaultValue: { sets: [], names: {} } as IconSearchIndex
  });
  private readonly iconNames = computed(() => {
    const index = this.iconIndex.hasValue() ? this.iconIndex.value() : { sets: [], names: {} };
    return Object.entries(index.names).map(([name, sets]) => ({ name, sets }));
  });

  /** True while the data a search needs is still downloading. */
  readonly loading = computed(() => this.wanted() && (this.fonts.isLoading() || this.iconIndex.isLoading()));

  /** Starts loading the icon index and font list. Safe to call again. */
  warm(): void {
    this.wanted.set(true);
  }

  /** Opens the overlay, scoped to the screen the user is on unless a scope is given. */
  open(scope?: SearchScope): void {
    this.scope.set(scope ?? scopeForUrl(this.router.url));
    this.query.set('');
    this.setPasted('');
    this.warm();
    this.isOpen.set(true);
  }

  /** Remembers the text pasted into the field and, once the detector has loaded, the tools that fit it. */
  async setPasted(text: string): Promise<void> {
    this.pasted.set(text);
    this.pastedDetections.set([]);
    if (!text.trim()) {
      return;
    }
    const { detectInput } = await this.pasteHints.loadDetector();
    if (this.pasted() === text) {
      this.pastedDetections.set(detectInput(text));
    }
  }

  close(): void {
    this.isOpen.set(false);
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  /** Runs a result: closes the overlay, then navigates or performs its action. */
  activate(result: SearchResult): void {
    this.close();
    if (result.action === 'toggle-theme') {
      this.theme.toggle();
    } else if (result.url) {
      if (result.handoff) {
        this.toolInput.send(result.url, result.handoff);
      }
      void this.router.navigate([result.url], {
        queryParams: result.queryParams,
        queryParamsHandling: result.merge ? 'merge' : undefined
      });
    }
  }

  /**
   * Grouped results for a query. Reads signals, so call it inside `computed()` and the result
   * updates when the data finishes loading. An empty query lists where to go instead.
   */
  search(scope: SearchScope, query: string): SearchGroup[] {
    const term = query.trim();
    const groups = term ? this.matchGroups(scope, term) : this.idleGroups(scope);
    const detected = this.detectedGroup(scope, term);
    return [...(detected ? [detected] : []), ...groups].filter(group => group.results.length > 0);
  }

  /**
   * The tools that fit text pasted into the field, while the field still holds that text. The field drops line
   * breaks, so the two are compared without whitespace. Colors are left out: the Colors group already offers them.
   */
  private detectedGroup(scope: SearchScope, term: string): SearchGroup | null {
    const pasted = this.pasted();
    if (scope !== 'all' || !pasted || pasted.replace(/\s+/g, '') !== term.replace(/\s+/g, '')) {
      return null;
    }
    const results = this.pastedDetections()
      .filter(item => !item.queryParams)
      .map<SearchResult>(item => ({
        id: `detected:${item.path}`,
        group: 'detected',
        title: this.translate.instant('DETECT.OPEN_IN', { tool: this.translate.instant(item.labelKey) }),
        detail: this.translate.instant(`DETECT.KIND.${item.kind}`),
        icon: toolRef(item.path)?.icon ?? '@tui.sparkles',
        url: item.path,
        handoff: { text: item.text ?? pasted, direction: item.direction },
      }));
    return { id: 'detected', label: 'DETECT.GROUP', results };
  }

  private matchGroups(scope: SearchScope, term: string): SearchGroup[] {
    const limit = scope === 'all' ? LIMIT_ALL : LIMIT_SCOPED;
    const groups: SearchGroup[] = [];
    if (scope === 'all' || scope === 'colors') {
      groups.push({ id: 'colors', label: 'SEARCH.GROUP.COLORS', results: this.colorResults(term, scope === 'colors') });
      groups.push({ id: 'tools', label: 'SEARCH.GROUP.TOOLS', results: this.destinationResults(scope, term, limit) });
    }
    if (scope === 'all') {
      groups.push({ id: 'actions', label: 'SEARCH.GROUP.ACTIONS', results: this.actionResults(term) });
    }
    if (scope === 'all' || scope === 'icons') {
      groups.push({ id: 'icons', label: 'SEARCH.GROUP.ICONS', results: this.iconResults(scope, term, limit) });
    }
    if (scope === 'all' || scope === 'fonts') {
      groups.push({ id: 'fonts', label: 'SEARCH.GROUP.FONTS', results: this.fontResults(scope, term, limit) });
    }
    return groups;
  }

  private idleGroups(scope: SearchScope): SearchGroup[] {
    if (scope === 'icons' || scope === 'fonts') {
      return [];
    }
    const destinations = scope === 'all' ? this.mainDestinations() : SUB_DESTINATIONS.filter(item => item.section === 'colors');
    const groups: SearchGroup[] = [];
    if (scope === 'all') {
      groups.push(
        { id: 'pinned', label: 'SEARCH.GROUP.PINNED', results: this.shortcuts.pinned().map(tool => this.toolResult('pinned', tool)) },
        { id: 'recent', label: 'SEARCH.GROUP.RECENT', results: this.shortcuts.recents().map(tool => this.toolResult('recent', tool)) }
      );
    }
    groups.push({
      id: 'tools',
      label: 'SEARCH.GROUP.TOOLS',
      results: destinations.map(item => this.toResult(item))
    });
    if (scope === 'all') {
      groups.push({ id: 'actions', label: 'SEARCH.GROUP.ACTIONS', results: this.actions() });
    }
    return groups;
  }

  private mainDestinations(): Destination[] {
    return this.tabs().map<Destination>(tab => ({
      id: tab.href,
      labelKey: tab.label,
      url: `/${tab.href}`,
      icon: sectionIcon(tab.href),
      section: tab.href,
      keywords: ''
    }));
  }

  /** A pinned or recent tool: its name, and the section it belongs to as the detail. */
  private toolResult(group: 'pinned' | 'recent', tool: ToolRef): SearchResult {
    return {
      id: `${group}:${tool.path}`,
      group,
      title: this.translate.instant(tool.labelKey),
      detail: this.translate.instant(`MAIN.TABS.${tool.base.toUpperCase()}`),
      icon: tool.icon,
      url: tool.path,
    };
  }

  private toResult(item: Destination): SearchResult {
    return { id: `tools:${item.id}`, group: 'tools', title: this.translate.instant(item.labelKey), icon: item.icon, url: item.url };
  }

  private destinationResults(scope: SearchScope, term: string, limit: number): SearchResult[] {
    const pool = [...(scope === 'all' ? this.mainDestinations() : []), ...SUB_DESTINATIONS].filter(item => scope === 'all' || item.section === 'colors');
    const labelled = pool.map(item => ({ item, text: `${this.translate.instant(item.labelKey)} ${item.keywords}` }));
    return rankMatches(labelled, term, entry => entry.text, limit).items.map(entry => this.toResult(entry.item));
  }

  private actions(): SearchResult[] {
    const toDark = this.theme.mode() === 'light';
    return [{
      id: 'actions:theme',
      group: 'actions',
      title: this.translate.instant(toDark ? 'SEARCH.ACTION.DARK' : 'SEARCH.ACTION.LIGHT'),
      icon: toDark ? '@tui.moon' : '@tui.sun',
      action: 'toggle-theme'
    }];
  }

  private actionResults(term: string): SearchResult[] {
    const keywords = 'theme appearance dark light mode switch';
    return this.actions().filter(action => rankMatches([action], term, item => `${item.title} ${keywords}`, 1).total > 0);
  }

  private colorResults(term: string, scoped: boolean): SearchResult[] {
    if (!scoped && !looksLikeColor(term)) {
      return [];
    }
    const color = parseColor(term);
    if (!color) {
      return [];
    }
    const bare = color.hex.slice(1).toLowerCase();
    return [
      {
        id: 'colors:inspect',
        group: 'colors',
        title: this.translate.instant('SEARCH.COLOR.INSPECT', { color: color.hex }),
        detail: this.translate.instant('SEARCH.COLOR.INSPECT_DETAIL'),
        icon: '@tui.pipette',
        swatch: color.hex,
        url: '/colors/inspector',
        queryParams: { c: bare }
      },
      {
        id: 'colors:contrast',
        group: 'colors',
        title: this.translate.instant('SEARCH.COLOR.CONTRAST', { color: color.hex }),
        detail: this.translate.instant('SEARCH.COLOR.CONTRAST_DETAIL'),
        icon: '@tui.contrast',
        swatch: color.hex,
        url: '/colors/contrast',
        queryParams: { fg: bare }
      }
    ];
  }

  /**
   * Adds the row that filters the whole Icons or Fonts screen by the query. Inside that screen's scope it
   * comes first, so Enter applies the filter the way an in-page search box would. Under "everything" it
   * closes the group, and only when more matches exist than are listed.
   */
  private withShowAll(results: SearchResult[], hasMore: boolean, row: SearchResult, scope: SearchScope): SearchResult[] {
    if (results.length === 0) {
      return results;
    }
    if (scope === 'all') {
      return hasMore ? [...results, row] : results;
    }
    return [row, ...results];
  }

  private iconResults(scope: SearchScope, term: string, limit: number): SearchResult[] {
    const index = this.iconIndex.hasValue() ? this.iconIndex.value() : null;
    if (!index) {
      return [];
    }
    const ranked = rankMatches(this.iconNames(), term, entry => entry.name, limit, entry => entry.sets.length);
    const results = ranked.items.map<SearchResult>(entry => ({
      id: `icons:${entry.name}`,
      group: 'icons',
      title: entry.name,
      detail: entry.sets.length === 1
        ? index.sets[entry.sets[0]]?.[1]
        : this.translate.instant('SEARCH.ICON.LIBRARIES', { count: entry.sets.length }),
      icon: '@tui.shapes',
      url: '/icons',
      queryParams: { q: entry.name.replace(/-/g, ' '), set: index.sets[entry.sets[0]]?.[0] ?? '' }
    }));
    return this.withShowAll(results, ranked.total > ranked.items.length, {
      id: 'icons:more',
      group: 'icons',
      title: this.translate.instant('SEARCH.ICON.MORE', { count: ranked.total }),
      icon: '@tui.list-filter',
      url: '/icons',
      queryParams: { q: term },
      merge: true
    }, scope);
  }

  private fontResults(scope: SearchScope, term: string, limit: number): SearchResult[] {
    const fonts = this.fonts.hasValue() ? this.fonts.value() : [];
    const ranked = rankMatches(fonts, term, font => font.family, limit);
    const results = ranked.items.map<SearchResult>(font => ({
      id: `fonts:${font.family}`,
      group: 'fonts',
      title: font.family,
      detail: font.category,
      icon: '@tui.type',
      url: `/fonts/${fontId(font.family)}`
    }));
    return this.withShowAll(results, ranked.total > ranked.items.length, {
      id: 'fonts:more',
      group: 'fonts',
      title: this.translate.instant('SEARCH.FONT.MORE', { count: ranked.total }),
      icon: '@tui.list-filter',
      url: '/fonts',
      queryParams: { q: term },
      merge: true
    }, scope);
  }
}

/** The search scope that matches a URL: the Icons, Fonts and Colors screens narrow it, everything else searches all. */
export function scopeForUrl(url: string): SearchScope {
  const section = sectionOf(url);
  return section === 'icons' || section === 'fonts' || section === 'colors' ? section : 'all';
}

/**
 * Whether a term is clearly a color. Plain short hex such as "add" or "bad" is also a valid color,
 * so when searching everything only `#hex`, six or more hex digits, color functions and CSS names count.
 */
export function looksLikeColor(term: string): boolean {
  const text = term.trim();
  if (text.startsWith('#') || COLOR_FUNCTION.test(text)) {
    return true;
  }
  if (BARE_HEX.test(text)) {
    return text.length >= 6;
  }
  return NAMED_COLOR.test(text);
}
