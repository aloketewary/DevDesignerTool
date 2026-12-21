import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SafeSvgPipe } from '../../safe-svg.pipe';
import { CatalogEntry } from '../../models/catalog';

/**
 * Renders one normalized catalog entry at a fixed outer box, whatever its renderer kind.
 * Inline SVG is expected to be adapter-validated and goes through `SafeSvgPipe`.
 * Decorative by default (`aria-hidden`); pass `label` to expose it as an image.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icon-glyph',
  imports: [SafeSvgPipe],
  host: {
    '[style.--icon-glyph-size.px]': 'size()',
    '[attr.role]': 'label() ? "img" : null',
    '[attr.aria-label]': 'label() || null',
    '[attr.aria-hidden]': 'label() ? null : "true"'
  },
  template: `
    @switch (entry().renderer.kind) {
      @case ('inline-svg') {
        <span class="glyph glyph-svg" [innerHTML]="entry().renderer.value | safeSvg"></span>
      }
      @case ('font-class') {
        <i class="glyph glyph-font fa {{ fontClass() }}"></i>
      }
      @case ('ligature') {
        <i class="glyph glyph-ligature material-icons">{{ entry().renderer.value }}</i>
      }
    }
  `,
  styleUrl: './icon-glyph.component.scss'
})
export class IconGlyphComponent {
  readonly entry = input.required<CatalogEntry>();
  /** Outer glyph box in CSS pixels. */
  readonly size = input<number>(24);
  /** Accessible name. Leave empty when the glyph sits next to its own text. */
  readonly label = input<string>('');

  protected readonly fontClass = computed(() => this.entry().renderer.value);
}
