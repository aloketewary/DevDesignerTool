import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, Injector, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { ToolShortcutsService } from '../../services/tool-shortcuts.service';

/**
 * The title block every tool screen starts with: a mono eyebrow, the page's only `<h1>`, an optional
 * intro line, then any projected meta content. Elements marked `pageActions` sit at the end of the row.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-page-header',
  templateUrl: './page-header.component.html',
  styleUrls: ['./page-header.component.scss'],
  imports: [TranslatePipe, TuiButton, TuiIcon]
})
export class PageHeaderComponent {
  readonly eyebrow = input('');
  readonly heading = input.required<string>();
  readonly intro = input('');
  /** Id for the `<h1>`, for a section that points `aria-labelledby` at it. */
  readonly headingId = input<string | null>(null);
  /**
   * Shows that what you enter on this page is processed in the browser and sent nowhere. Set it only on pages
   * that make no request with user data. `scripts/verify-local-only.mjs` checks the tool folders for network calls.
   */
  readonly localOnly = input(false, { transform: booleanAttribute });
  /** Shows a star that pins this tool. Set it on tool pages only. */
  readonly pinnable = input(false, { transform: booleanAttribute });

  private readonly injector = inject(Injector);
  /** Looked up only on tool pages, so other pages never start the service or read the router. */
  private readonly shortcuts = computed(() => (this.pinnable() ? this.injector.get(ToolShortcutsService) : null));
  protected readonly toolPath = computed(() => this.shortcuts()?.currentTool() ?? null);
  protected readonly pinned = computed(() => {
    const path = this.toolPath();
    return path !== null && (this.shortcuts()?.favorites().includes(path) ?? false);
  });

  protected togglePin(): void {
    const path = this.toolPath();
    if (path) {
      this.shortcuts()?.toggle(path);
    }
  }
}
