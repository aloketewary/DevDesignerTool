import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogEntry } from '../../models/catalog';
import { findRelatedIcons } from '../../utils/icon-relations';
import { IconGlyphComponent } from '../icon-glyph/icon-glyph.component';

/**
 * The selected icon's same-name icons in the other ready collections, and a few icons with similar names. Matching is
 * by name only; the copy says so. Picking a row asks the page to show that entry instead.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-related-icons',
  imports: [IconGlyphComponent, TranslatePipe],
  templateUrl: './related-icons.component.html',
  styleUrl: './related-icons.component.scss'
})
export class RelatedIconsComponent {
  /** The icon whose relatives are listed. */
  readonly entry = input.required<CatalogEntry>();
  /** Every entry of every ready collection. */
  readonly entries = input.required<readonly CatalogEntry[]>();
  readonly picked = output<CatalogEntry>();

  protected readonly relations = computed(() => findRelatedIcons(this.entry(), this.entries()));
}
