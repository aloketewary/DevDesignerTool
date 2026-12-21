import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The title block every tool screen starts with: a mono eyebrow, the page's only `<h1>`, an optional
 * intro line, then any projected meta content. Elements marked `pageActions` sit at the end of the row.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-page-header',
  templateUrl: './page-header.component.html',
  styleUrls: ['./page-header.component.scss']
})
export class PageHeaderComponent {
  readonly eyebrow = input('');
  readonly heading = input.required<string>();
  readonly intro = input('');
  /** Id for the `<h1>`, for a section that points `aria-labelledby` at it. */
  readonly headingId = input<string | null>(null);
}
