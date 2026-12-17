import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiTitle } from '@taiga-ui/core';
import { TuiBadge } from '@taiga-ui/kit';
import { TuiCardLarge, TuiCardMedium, TuiHeader } from '@taiga-ui/layout';
import { catchError, of } from 'rxjs';
import { AppStats } from '../shared/model/app-stats';
import { MainTabs } from '../shared/model/main-tabs';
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

interface Kpi {
  readonly label: string;
  readonly value: string;
}

/** What each card shows in its specimen area. Only the fields for its kind are set. */
interface Preview {
  readonly kind: 'icons' | 'fonts' | 'colors' | 'about' | 'none';
  readonly caption?: string;
  readonly params?: Record<string, number | string>;
  readonly glyphs?: readonly string[];
  readonly families?: readonly string[];
  readonly swatches?: readonly { readonly name: string; readonly hex: string }[];
  readonly version?: string;
}

const SCREEN_META: Readonly<Record<string, ScreenMeta>> = {
  icons: { icon: '@tui.shapes', description: 'DASHBOARD.SCREENS.ICONS' },
  fonts: { icon: '@tui.type', description: 'DASHBOARD.SCREENS.FONTS' },
  colors: { icon: '@tui.palette', description: 'DASHBOARD.SCREENS.COLORS' },
  palette: { icon: '@tui.swatch-book', description: 'DASHBOARD.SCREENS.PALETTE' },
  about: { icon: '@tui.book-open', description: 'DASHBOARD.SCREENS.ABOUT' },
};

const FALLBACK_META: ScreenMeta = { icon: '@tui.layout-grid', description: '' };
const READY: StatusPill = { key: 'DASHBOARD.PILL.READY', tone: 'positive' };
const NO_PREVIEW: Preview = { kind: 'none' };
const ARROW_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

const format = (value: number): string => value.toLocaleString('en-US');

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  imports: [RouterLink, TranslatePipe, TuiBadge, TuiButton, TuiCardLarge, TuiCardMedium, TuiHeader, TuiTitle]
})
export class DashboardComponent {
  private readonly uiService = inject(UiService);
  private readonly router = inject(Router);
  private readonly recentSections = inject(RecentSectionsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  /** Null while loading or if the file is missing; the dashboard then hides the KPI tiles and shows Ready pills. */
  private readonly stats = toSignal(
    this.uiService.getAppStats().pipe(catchError(() => of(null))),
    { initialValue: null as AppStats | null }
  );

  protected readonly kpis = computed<Kpi[]>(() => {
    const s = this.stats();
    if (!s) {
      return [];
    }
    return [
      { label: 'DASHBOARD.KPI.ICONS', value: format(s.icons.total) },
      { label: 'DASHBOARD.KPI.LIBRARIES', value: `${s.icons.libraries} / ${s.icons.listed}` },
      { label: 'DASHBOARD.KPI.FONTS', value: format(s.fonts.families) },
      { label: 'DASHBOARD.KPI.COLORS', value: format(s.colors.palettes) },
    ];
  });

  protected readonly cards = computed(() => {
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
    if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) {
      return;
    }
    if (ARROW_KEYS.includes(event.key)) {
      if (this.moveFocus(event.key)) {
        event.preventDefault();
      }
      return;
    }
    // Number keys 1 to 4 open the matching card.
    const card = this.cards().find(item => item.shortcut === event.key);
    if (card) {
      event.preventDefault();
      void this.router.navigateByUrl(`/${card.tab.href}`);
    }
  }

  /** Moves the card's light spot to the pointer. CSS draws the glow from these two variables. */
  protected spotlight(event: PointerEvent): void {
    const card = event.currentTarget as HTMLElement;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    card.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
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
      case 'about':
        return { kind: 'about', version: s.version, caption: 'DASHBOARD.PREVIEW.ABOUT' };
      default:
        return NO_PREVIEW;
    }
  }
}
