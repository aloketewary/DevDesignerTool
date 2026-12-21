import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiIcon, TuiInput, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { TuiBadge } from '@taiga-ui/kit';
import { TuiCardLarge, TuiHeader } from '@taiga-ui/layout';
import { catchError, of } from 'rxjs';
import { PageHeaderComponent } from '../shared/components/page-header/page-header.component';
import { StateMessageComponent } from '../shared/components/state-message/state-message.component';
import { AppStats } from '../shared/model/app-stats';
import { MainTabs } from '../shared/model/main-tabs';
import { GlobalSearchService } from '../search/global-search.service';
import { SearchResultsComponent } from '../search/search-results.component';
import { RecentSectionsService } from '../shared/services/recent-sections.service';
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
  prompt: { icon: '@tui.sparkles', description: 'DASHBOARD.SCREENS.PROMPT' },
  kit: { icon: '@tui.package', description: 'DASHBOARD.SCREENS.KIT' },
  text: { icon: '@tui.text', description: 'DASHBOARD.SCREENS.TEXT' },
  json: { icon: '@tui.braces', description: 'DASHBOARD.SCREENS.JSON' },
  about: { icon: '@tui.book-open', description: 'DASHBOARD.SCREENS.ABOUT' },
};

const FALLBACK_META: ScreenMeta = { icon: '@tui.layout-grid', description: '' };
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
    PageHeaderComponent,
    RouterLink,
    SearchResultsComponent,
    StateMessageComponent,
    TranslatePipe,
    TuiBadge,
    TuiButton,
    TuiCardLarge,
    TuiHeader,
    TuiIcon,
    TuiInput,
    TuiTextfield,
    TuiTitle
  ]
})
export class DashboardComponent {
  private readonly uiService = inject(UiService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly recentSections = inject(RecentSectionsService);
  protected readonly globalSearch = inject(GlobalSearchService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');
  protected readonly results = viewChild(SearchResultsComponent);

  private readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  /** Null while loading or if the file is missing; the cards then show Ready pills without previews. */
  private readonly stats = toSignal(
    this.uiService.getAppStats().pipe(catchError(() => of(null))),
    { initialValue: null as AppStats | null }
  );

  /** Raw search text as typed. Cards are filtered against its trimmed, lowercase form. */
  protected readonly query = signal('');


  protected readonly cards = computed<DashboardCard[]>(() => {
    const s = this.stats();
    return this.tabs().map((tab, index) => {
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

  /** Cards whose translated label or description contains the search text. Shortcuts keep their original numbers. */
  protected readonly visibleCards = computed<DashboardCard[]>(() => {
    const needle = this.query().trim().toLowerCase();
    const all = this.cards();
    if (!needle) {
      return all;
    }
    return all.filter(card => this.searchText(card).includes(needle));
  });

  /** Icons, fonts and colors that match the search text. Tools are already filtered as cards below. */
  protected readonly matches = computed(() =>
    this.globalSearch.search('all', this.query()).filter(group => group.id === 'icons' || group.id === 'fonts' || group.id === 'colors')
  );
  protected readonly total = computed(() => this.cards().length);

  /** Most recently opened sections that exist as cards, most recent first. */
  protected readonly recent = computed(() => {
    const cards = this.cards();
    return this.recentSections.recent()
      .map(href => cards.find(card => card.tab.href === href))
      .filter(card => card !== undefined);
  });

  @HostListener('window:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target as HTMLElement | null;
    const typing = !!target && (target.isContentEditable || TYPING_TAGS.includes(target.tagName));

    if (event.key === '/' && !typing) {
      event.preventDefault();
      this.searchInput().nativeElement.focus();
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

  protected onQuery(value: string): void {
    this.query.set(value);
  }
  protected onSearchKey(event: KeyboardEvent): void {
    if (this.results()?.handleKey(event)) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      this.openFirst();
    } else if (event.key === 'Escape') {
      this.clearQuery();
    }
  }

  /** Enter in the search field opens the first visible tool. */
  protected openFirst(): void {
    const first = this.visibleCards()[0];
    if (first) {
      void this.router.navigateByUrl(`/${first.tab.href}`);
    }
  }

  protected clearQuery(): void {
    this.query.set('');
    this.searchInput().nativeElement.focus();
  }

  /** Moves the card's light spot to the pointer. CSS draws the glow from these two variables. */
  protected spotlight(event: PointerEvent): void {
    const card = event.currentTarget as HTMLElement;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    card.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  }

  private searchText(card: DashboardCard): string {
    const label = this.translate.instant(card.tab.label);
    const description = card.description ? this.translate.instant(card.description) : '';
    return `${label} ${description} ${card.tab.href}`.toLowerCase();
  }

  /**
   * Arrow keys move focus between the cards' Open buttons, following the grid: left and right step by one,
   * up and down step by one row. Returns false when the key does not move focus.
   */
  private moveFocus(key: string): boolean {
    const root = this.host.nativeElement;
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('.cards a.open'));
    if (links.length === 0) {
      return false;
    }
    const current = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (current < 0) {
      if (key === 'ArrowRight' || key === 'ArrowDown') {
        links[0].focus();
        return true;
      }
      return false;
    }
    const columns = this.columnCount(root.querySelector<HTMLElement>('.cards'));
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key] ?? 0;
    const next = current + step;
    if (next < 0 || next >= links.length) {
      return false;
    }
    links[next].focus();
    return true;
  }

  private columnCount(grid: HTMLElement | null): number {
    if (!grid) {
      return 1;
    }
    const template = getComputedStyle(grid).gridTemplateColumns;
    return Math.max(1, template.split(' ').filter(Boolean).length);
  }

  private pillFor(href: string, s: AppStats | null): StatusPill {
    if (href === 'icons' && s && s.icons.libraries < s.icons.listed) {
      return { key: 'DASHBOARD.PILL.PENDING', tone: 'warning' };
    }
    return READY;
  }

  private previewFor(href: string, s: AppStats | null): Preview {
    if (href === 'prompt') {
      return { kind: 'prompt', caption: 'DASHBOARD.PREVIEW.PROMPT', example: 'DASHBOARD.PREVIEW.PROMPT_EXAMPLE' };
    }
    if (href === 'json') {
      return { kind: 'json', caption: 'DASHBOARD.PREVIEW.JSON' };
    }
    if (href === 'text') {
      return { kind: 'text', caption: 'DASHBOARD.PREVIEW.TEXT', chips: ['Separator', 'Base64', 'URL', 'Lines', 'UUID', 'SHA-256'] };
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
