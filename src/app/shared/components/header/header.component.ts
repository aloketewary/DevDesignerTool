import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiIcon, TuiPopup, TuiTitle } from '@taiga-ui/core';
import { TuiDrawer } from '@taiga-ui/kit';
import { TuiAppBar, TuiHeader, TuiNavigation } from '@taiga-ui/layout';
import { catchError, map, of } from 'rxjs';
import { GlobalSearchService } from '../../../search/global-search.service';
import packageJson from '../../../../../package.json';
import { MainTabs } from '../../model/main-tabs';
import { ThemeService } from '../../services/theme.service';
import { UiService } from '../../services/ui.service';
import { groupTabs } from '../../utils/section-groups';
import { sectionIcon } from '../../utils/section-icons';
import { injectCurrentSection, isToolBase, ToolNavGroup, toolNavGroups } from '../../utils/tool-nav';

/** Sections whose tools are listed under them in the drawer. */
const TOOL_MENUS: Readonly<Record<string, readonly ToolNavGroup[]>> = {
  json: toolNavGroups('json'),
  text: toolNavGroups('text'),
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  imports: [
    RouterLink, RouterLinkActive, TranslatePipe,
    TuiAppBar, TuiButton, TuiDrawer, TuiHeader, TuiIcon, TuiNavigation, TuiPopup, TuiTitle,
  ]
})
export class HeaderComponent {
  private readonly uiService = inject(UiService);
  protected readonly theme = inject(ThemeService);
  protected readonly search = inject(GlobalSearchService);
  protected readonly shortcut = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '') ? '⌘K' : 'Ctrl K';

  protected readonly appVersion = packageJson.version;
  protected readonly open = signal(false);
  protected readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  protected readonly groups = computed(() => groupTabs(this.tabs()));
  /** Below the desktop breakpoint the sections live in this drawer; above it the sidebar shows them. */
  protected readonly small = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959.98px)').pipe(map(state => state.matches)),
    { initialValue: false }
  );

  protected readonly menus = TOOL_MENUS;
  protected readonly currentSection = injectCurrentSection();
  /** The section whose tools are listed. It follows the page and the user can fold it. */
  protected readonly unfolded = linkedSignal<string, string | null>({
    source: this.currentSection,
    computation: (section, previous) => (isToolBase(section) ? section : (previous?.value ?? null)),
  });
  protected toggleMenu(href: string): void {
    this.unfolded.update(current => (current === href ? null : href));
  }
  protected iconFor(href: string): string {
    return sectionIcon(href);
  }
}
