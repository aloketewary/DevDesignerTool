import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogEntry } from '../../models/catalog';
import { IconGlyphComponent } from '../icon-glyph/icon-glyph.component';

/**
 * Static previews of one catalog entry in a button, a navigation item and a list row.
 * The previews are decorative (`aria-hidden`, not focusable); the labelled region and the
 * visible captions carry the meaning. Colours come only from the application theme tokens.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sample-contexts',
  imports: [IconGlyphComponent, TranslatePipe],
  templateUrl: './sample-contexts.component.html',
  styleUrl: './sample-contexts.component.scss'
})
export class SampleContextsComponent {
  readonly entry = input.required<CatalogEntry>();
}
