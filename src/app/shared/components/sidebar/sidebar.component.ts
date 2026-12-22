import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiChevron } from '@taiga-ui/kit';
import { TuiNavigation } from '@taiga-ui/layout';
import { catchError, map, of } from 'rxjs';
import packageJson from '../../../../../package.json';
import { MainTabs } from '../../model/main-tabs';
import { UiService } from '../../services/ui.service';
import { groupTabs } from '../../utils/section-groups';
import { sectionIcon } from '../../utils/section-icons';
import { injectCurrentSection, isToolBase, ToolNavGroup, toolNavGroups } from '../../utils/tool-nav';

/** Sections whose tools are listed under them as a second menu level. */
const TOOL_MENUS: Readonly<Record<string, readonly ToolNavGroup[]>> = {
  json: toolNavGroups('json'),
  text: toolNavGroups('text'),
};

/** Desktop navigation: a collapsible Taiga sidebar with the main sections. Renders nothing on small screens. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  imports: [RouterLink, TranslatePipe, TuiChevron, TuiNavigation],
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent {
  private readonly uiService = inject(UiService);

  protected readonly desktop = toSignal(
    inject(BreakpointObserver).observe('(min-width: 960px)').pipe(map(state => state.matches)),
    { initialValue: true }
  );

  protected readonly expanded = signal(true);

  protected readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  protected readonly groups = computed(() => groupTabs(this.tabs()));
  protected readonly appVersion = packageJson.version;
  protected readonly currentSection = injectCurrentSection();
  /** Sections with their tool list unfolded. Opening a tool section closes the other; other pages leave it as is. */
  private readonly unfolded = linkedSignal<string, ReadonlySet<string>>({
    source: this.currentSection,
    computation: (section, previous) => (isToolBase(section) ? new Set([section]) : (previous?.value ?? new Set<string>())),
  });
  protected readonly menus = TOOL_MENUS;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    // A long tool list scrolls inside the sidebar. Bring the open tool into view once the sections have loaded and unfolded.
    effect(onCleanup => {
      this.tabs();
      this.currentSection();
      const timer = setTimeout(() => this.host.nativeElement.querySelector('a[tuiAsideItem]._active')?.scrollIntoView?.({ block: 'nearest' }), 450);
      onCleanup(() => clearTimeout(timer));
    });
  }
  protected isUnfolded(href: string): boolean {
    return this.unfolded().has(href);
  }
  protected setUnfolded(href: string, open: boolean): void {
    this.unfolded.update(set => {
      const next = new Set(set);
      if (open) {
        next.add(href);
      } else {
        next.delete(href);
      }
      return next;
    });
  }

  protected iconFor(href: string): string {
    return sectionIcon(href);
  }

  protected toggle(): void {
    this.expanded.update(value => !value);
  }
}
