import { NgTemplateOutlet } from '@angular/common';
import { SpotlightDirective } from '../shared/directives/spotlight.directive';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, UrlTree } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { TuiBadge } from '@taiga-ui/kit';
import { TuiCardLarge } from '@taiga-ui/layout';
import { catchError, of } from 'rxjs';
import { PageHeaderComponent } from '../shared/components/page-header/page-header.component';
import { StateMessageComponent } from '../shared/components/state-message/state-message.component';
import { AppStats } from '../shared/model/app-stats';
import { MainTabs } from '../shared/model/main-tabs';
import { decodeScheme } from '../colors/utils/palette-generator';
import { parseColor } from '../colors/utils/color-tools';
import { GlobalSearchService } from '../search/global-search.service';
import { ProjectService } from '../shared/services/project.service';
import { FavoriteSectionsService } from '../shared/services/favorite-sections.service';
import { LastVisitService } from '../shared/services/last-visit.service';
import { RecentSectionsService } from '../shared/services/recent-sections.service';
import { groupTabs } from '../shared/utils/section-groups';
import { UiService } from '../shared/services/ui.service';

interface ScreenMeta {
  readonly icon: string;
  readonly description: string;
}

interface StatusPill {
  readonly key: string;
  readonly tone: 'positive' | 'warning';
}


/** What each card shows in its specimen area. Only the fields for its kind are set. */
interface Preview {
  readonly kind: 'icons' | 'fonts' | 'colors' | 'about' | 'palette' | 'prompt' | 'kit' | 'json' | 'text' | 'none';
  readonly caption?: string;
  readonly params?: Record<string, number | string>;
  readonly example?: string;
  readonly chips?: readonly string[];
  readonly glyphs?: readonly string[];
  readonly families?: readonly string[];
  readonly swatches?: readonly { readonly name: string; readonly hex: string }[];
  readonly version?: string;
}

interface DashboardCard {
  readonly tab: MainTabs;
  readonly index: number;
  readonly shortcut: string;
  readonly icon: string;
  readonly description: string;
  readonly pill: StatusPill;
  readonly preview: Preview;
}

const SCREEN_META: Readonly<Record<string, ScreenMeta>> = {
  icons: { icon: '@tui.shapes', description: 'DASHBOARD.SCREENS.ICONS' },
  fonts: { icon: '@tui.type', description: 'DASHBOARD.SCREENS.FONTS' },
  colors: { icon: '@tui.palette', description: 'DASHBOARD.SCREENS.COLORS' },
  palette: { icon: '@tui.swatch-book', description: 'DASHBOARD.SCREENS.PALETTE' },
  ai: { icon: '@tui.sparkles', description: 'DASHBOARD.SCREENS.AI' },
  kit: { icon: '@tui.package', description: 'DASHBOARD.SCREENS.KIT' },
  text: { icon: '@tui.text', description: 'DASHBOARD.SCREENS.TEXT' },
  frontend: { icon: '@tui.layout-template', description: 'DASHBOARD.SCREENS.FRONTEND' },
  devops: { icon: '@tui.server-cog', description: 'DASHBOARD.SCREENS.DEVOPS' },
  json: { icon: '@tui.braces', description: 'DASHBOARD.SCREENS.JSON' },
  about: { icon: '@tui.book-open', description: 'DASHBOARD.SCREENS.ABOUT' },
};

const FALLBACK_META: ScreenMeta = { icon: '@tui.layout-grid', description: '' };
/** Sections that stay in the sidebar but do not get a card. */
const HIDDEN_CARD = 'about';
const READY: StatusPill = { key: 'DASHBOARD.PILL.READY', tone: 'positive' };
const NO_PREVIEW: Preview = { kind: 'none' };
const ARROW_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

const format = (value: number): string => value.toLocaleString('en-US');

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard',
  host: { class: 'page' },
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  imports: [
    SpotlightDirective,
    NgTemplateOutlet,
    PageHeaderComponent,
    RouterLink,
    StateMessageComponent,
    TranslatePipe,
    TuiBadge,
    TuiButton,
    TuiCardLarge,
    TuiIcon
  ]
})
export class DashboardComponent {
  private readonly uiService = inject(UiService);
  private readonly router = inject(Router);
  private readonly recentSections = inject(RecentSectionsService);
  private readonly favorites = inject(FavoriteSectionsService);
  private readonly lastVisit = inject(LastVisitService);
  protected readonly project = inject(ProjectService);
  /** The 500 shade of each family in the project palette, for the swatch strip. */
  protected readonly projectSwatches = computed(() =>
    (this.project.scheme()?.families ?? []).map(scale => ({
      name: scale.name,
      hex: (scale.shades.find(shade => shade.step === 500) ?? scale.shades[0]).hex
    }))
  );
  /** Query params for the Handoff sheet: the project palette and font. */
  protected readonly projectParams = computed(() => {
    const { palette, font, headingFont } = this.project.project();
    return { ...(palette ? { p: palette } : {}), ...(font ? { font } : {}), ...(headingFont ? { heading: headingFont } : {}) };
  });
  protected readonly globalSearch = inject(GlobalSearchService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  /** Null while loading or if the file is missing; the cards then show Ready pills without previews. */
  private readonly stats = toSignal(
    this.uiService.getAppStats().pipe(catchError(() => of(null))),
    { initialValue: null as AppStats | null }
  );



  protected readonly cards = computed<DashboardCard[]>(() => {
    const s = this.stats();
    return this.tabs().filter(tab => tab.href !== HIDDEN_CARD).map((tab, index) => {
      const meta = SCREEN_META[tab.href] ?? FALLBACK_META;
      return {
        tab,
        index,
        shortcut: String(index + 1),
        icon: meta.icon,
        description: meta.description,
        pill: this.pillFor(tab.href, s),
        preview: this.previewFor(tab.href, s),
      };
    });
  });

  /** Most recently opened sections that exist as cards, most recent first, each linking to the page last open in it. */
  protected readonly recent = computed<{ card: DashboardCard; link: UrlTree }[]>(() => {
    const cards = this.cards();
    return this.recentSections.recent()
      .map(href => cards.find(card => card.tab.href === href))
      .filter(card => card !== undefined)
      .map(card => ({ card, link: this.lastVisit.treeFor(card.tab.href) }));
  });
  /** Cards the user pinned, in pin order. */
  protected readonly pinned = computed(() => {
    const cards = this.cards();
    return this.favorites.favorites()
      .map(href => cards.find(card => card.tab.href === href))
      .filter(card => card !== undefined);
  });
  /** The remaining cards under the same group labels as the sidebar. Pinned cards leave their group. */
  protected readonly groups = computed(() => {
    const cards = this.cards();
    const unpinned = cards.filter(card => !this.favorites.has(card.tab.href)).map(card => card.tab);
    return groupTabs(unpinned).map(group => ({
      id: group.id,
      label: group.label,
      cards: group.tabs.map(tab => cards.find(card => card.tab.href === tab.href)).filter(card => card !== undefined)
    }));
  });
  protected isPinned(card: DashboardCard): boolean {
    return this.favorites.has(card.tab.href);
  }
  protected togglePin(card: DashboardCard): void {
    this.favorites.toggle(card.tab.href);
  }
  @HostListener('window:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const typing = !!target && (target.isContentEditable || TYPING_TAGS.includes(target.tagName));

    if (event.key === '/' && !typing) {
      event.preventDefault();
      this.globalSearch.open('all');
      return;
    }
    if (typing) {
      return;
    }
    if (ARROW_KEYS.includes(event.key)) {
      if (this.moveFocus(event.key)) {
        event.preventDefault();
      }
      return;
    }
    // Number keys open the matching card.
    const card = this.cards().find(item => item.shortcut === event.key);
    if (card) {
      event.preventDefault();
      void this.router.navigateByUrl(`/${card.tab.href}`);
    }
  }


  /**
   * Arrow keys move focus between the cards' links to the nearest card in that direction, so it follows the layout
   * across the groups even when a group has fewer cards than the one above. Returns false when nothing is that way.
   */
  private moveFocus(key: string): boolean {
    const links = Array.from(this.host.nativeElement.querySelectorAll<HTMLAnchorElement>('.cards a.open'));
    if (links.length === 0) {
      return false;
    }
    const active = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (active < 0) {
      if (key === 'ArrowRight' || key === 'ArrowDown') {
        links[0].focus();
        return true;
      }
      return false;
    }
    const from = this.center(links[active]);
    let best: { link: HTMLAnchorElement; score: number } | null = null;
    links.forEach((link, index) => {
      if (index === active) {
        return;
      }
      const to = this.center(link);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const [along, across] = key === 'ArrowLeft' ? [-dx, dy] : key === 'ArrowRight' ? [dx, dy] : key === 'ArrowUp' ? [-dy, dx] : [dy, dx];
      // Same row for left and right (within half a card), strictly further down or up for the other two.
      const sameLine = key === 'ArrowLeft' || key === 'ArrowRight' ? Math.abs(across) < 40 : along > 40;
      if (along <= 0 || !sameLine) {
        return;
      }
      const score = along + Math.abs(across) * 2;
      if (!best || score < best.score) {
        best = { link, score };
      }
    });
    const target = best as { link: HTMLAnchorElement; score: number } | null;
    target?.link.focus();
    return target !== null;
  }
  private center(element: HTMLElement): { x: number; y: number } {
    const rect = element.closest('article')?.getBoundingClientRect() ?? element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  private pillFor(href: string, s: AppStats | null): StatusPill {
    if (href === 'icons' && s && s.icons.libraries < s.icons.listed) {
      return { key: 'DASHBOARD.PILL.PENDING', tone: 'warning' };
    }
    return READY;
  }

  /** The card's preview, replaced by the user's own last color, palette or search when there is one. */
  private previewFor(href: string, s: AppStats | null): Preview {
    const sample = this.samplePreview(href, s);
    return this.lastPreview(href, sample) ?? sample;
  }
  private lastPreview(href: string, sample: Preview): Preview | null {
    const params = this.lastVisit.paramsFor(href);
    switch (href) {
      case 'icons':
        return params['q'] && sample.kind === 'icons' ? { ...sample, caption: 'DASHBOARD.PREVIEW.LAST_SEARCH', params: { term: params['q'] } } : null;
      case 'colors': {
        const color = parseColor(params['c'] ?? params['fg'] ?? '');
        return color ? { kind: 'colors', swatches: [{ name: 'Last color', hex: color.hex }], caption: 'DASHBOARD.PREVIEW.LAST_COLOR', params: { hex: color.hex } } : null;
      }
      case 'palette':
      case 'kit': {
        const scheme = decodeScheme(params['p']);
        const swatches = scheme?.families.map(scale => ({
          name: scale.name,
          hex: (scale.shades.find(shade => shade.step === 500) ?? scale.shades[0]).hex
        }));
        return swatches?.length ? { kind: href === 'kit' ? 'kit' : 'palette', swatches, caption: 'DASHBOARD.PREVIEW.LAST_PALETTE' } : null;
      }
      case 'fonts': {
        const leaf = this.lastVisit.leafFor('fonts');
        return leaf && sample.kind === 'fonts' ? { ...sample, caption: 'DASHBOARD.PREVIEW.LAST_FONT', params: { font: leaf.replace(/-/g, ' ') } } : null;
      }
      default:
        return null;
    }
  }
  private samplePreview(href: string, s: AppStats | null): Preview {
    if (href === 'ai') {
      return { kind: 'prompt', caption: 'DASHBOARD.PREVIEW.PROMPT', example: 'DASHBOARD.PREVIEW.PROMPT_EXAMPLE' };
    }
    if (href === 'frontend') {
      return { kind: 'text', caption: 'DASHBOARD.PREVIEW.FRONTEND', chips: ['Shadow', 'Radius', 'Gradient', 'Grid', 'Flexbox', 'clamp()', 'rem', 'DPI', 'Aspect ratio', 'SVG', 'Base64'] };
    }
    if (href === 'devops') {
      return { kind: 'text', caption: 'DASHBOARD.PREVIEW.DEVOPS', chips: ['CIDR', 'Subnet', 'IPv6', 'Docker', '.env', 'HTTP codes', 'Headers'] };
    }
    if (href === 'json') {
      return { kind: 'json', caption: 'DASHBOARD.PREVIEW.JSON' };
    }
    if (href === 'text') {
      return { kind: 'text', caption: 'DASHBOARD.PREVIEW.TEXT', chips: ['SQL', 'Regex', 'Cron', 'cURL', 'JWT', 'Base64', 'HMAC', 'chmod', 'UUID'] };
    }
    if (!s) {
      return NO_PREVIEW;
    }
    switch (href) {
      case 'icons':
        return {
          kind: 'icons',
          glyphs: s.icons.sample,
          caption: 'DASHBOARD.PREVIEW.ICONS',
          params: { count: format(s.icons.total), libraries: s.icons.libraries },
        };
      case 'fonts':
        return {
          kind: 'fonts',
          families: s.fonts.sample,
          caption: 'DASHBOARD.PREVIEW.FONTS',
          params: { count: format(s.fonts.families) },
        };
      case 'colors':
        return {
          kind: 'colors',
          swatches: s.colors.swatches,
          caption: 'DASHBOARD.PREVIEW.COLORS',
          params: { count: s.colors.palettes },
        };
      case 'palette':
        return {
          kind: 'palette',
          swatches: s.colors.swatches.slice(0, 5),
          caption: 'DASHBOARD.PREVIEW.PALETTE',
        };
      case 'about':
        return { kind: 'about', version: s.version, caption: 'DASHBOARD.PREVIEW.ABOUT' };
      case 'kit':
        return { kind: 'kit', swatches: s.colors.swatches.slice(0, 5), caption: 'DASHBOARD.PREVIEW.KIT' };
      default:
        return NO_PREVIEW;
    }
  }
}
