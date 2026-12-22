import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiIcon } from '@taiga-ui/core';

/**
 * The title block every tool screen starts with: a mono eyebrow, the page's only `<h1>`, an optional
 * intro line, then any projected meta content. Elements marked `pageActions` sit at the end of the row.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-page-header',
  templateUrl: './page-header.component.html',
  styleUrls: ['./page-header.component.scss'],
  imports: [TranslatePipe, TuiIcon]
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
}
