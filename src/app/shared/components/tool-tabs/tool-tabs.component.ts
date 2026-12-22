import { afterRenderEffect, ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiIcon } from '@taiga-ui/core';

export interface ToolTab {
  readonly id: string;
  /** Translation key for the tab's name. Use `label` for text that is not translated. */
  readonly labelKey?: string;
  readonly label?: string;
  /** A Taiga icon such as `@tui.braces`. */
  readonly icon: string;
  /** Route the tab links to. A tab without one is a button that reports its id through `selectedChange`. */
  readonly link?: string;
}

export interface ToolTabGroup {
  /** Translation key for the group's caption. Use `label` for text that is not translated. */
  readonly labelKey?: string;
  readonly label?: string;
  readonly tabs: readonly ToolTab[];
}

/**
 * Switches between the tools or modes of one screen. Tabs with a `link` are router links, so each tool has its
 * own URL. Tabs without one are buttons for a choice held in the page: the page passes the chosen id in
 * `selected` and listens to `selectedChange`. Tabs are grouped, and each group is drawn as one segmented
 * control under a small caption.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-tool-tabs',
  templateUrl: './tool-tabs.component.html',
  styleUrls: ['./tool-tabs.component.scss'],
  imports: [RouterLink, RouterLinkActive, TranslatePipe, TuiIcon]
})
export class ToolTabsComponent {
  readonly groups = input.required<readonly ToolTabGroup[]>();
  /** Accessible name of the navigation or group. Give a translation key, or `label` for plain text. */
  readonly labelKey = input<string>();
  readonly label = input<string>();
  /** The chosen id, for tabs that are buttons. */
  readonly selected = input<string | null>(null);
  readonly selectedChange = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly navigated = toSignal(inject(Router).events.pipe(filter(event => event instanceof NavigationEnd)));

  constructor() {
    // On a phone the groups sit in one row that scrolls sideways. Keep the current tab in view.
    afterRenderEffect(() => {
      this.navigated();
      this.selected();
      this.groups();
      requestAnimationFrame(() => this.revealActive());
    });
  }

  private revealActive(): void {
    const strip = this.host.nativeElement.querySelector<HTMLElement>('.tool-tabs');
    const active = strip?.querySelector<HTMLElement>('.tab.is-active');
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) {
      return;
    }
    const stripBox = strip.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    strip.scrollLeft += activeBox.left + activeBox.width / 2 - (stripBox.left + stripBox.width / 2);
  }
}
