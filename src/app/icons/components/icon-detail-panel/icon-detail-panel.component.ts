import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogEntry } from '../../models/catalog';
import { normalizeIconName } from '../../utils/icon-matching';
import { IconGlyphComponent } from '../icon-glyph/icon-glyph.component';

/** Most entries the panel shows at once: one selection or a two-entry comparison. */
export const MAX_DETAIL_ENTRIES = 2;

/** Outer glyph box shared by every entry so renderers compare at one size. */
export const DETAIL_GLYPH_SIZE = 64;

/** Template context for the per-entry slots. `$implicit` is the entry the slot renders for. */
export interface IconDetailSlotContext {
  $implicit: CatalogEntry;
}

/**
 * Detail view for one selected entry or a side-by-side comparison of two.
 * Each entry gets its own column. Per-entry content (Sample Contexts, Copy Formats)
 * is supplied through `samplesTemplate` and `copyTemplate`, which render once per column.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icon-detail-panel',
  imports: [NgTemplateOutlet, TranslatePipe, IconGlyphComponent],
  templateUrl: './icon-detail-panel.component.html',
  styleUrl: './icon-detail-panel.component.scss'
})
export class IconDetailPanelComponent {
  /** Selected entries. Anything past the second is ignored. */
  readonly entries = input.required<readonly CatalogEntry[]>();
  /** Rendered once per entry below its metadata. Receives the entry as `$implicit`. */
  readonly samplesTemplate = input<TemplateRef<IconDetailSlotContext> | null>(null);
  /** Rendered once per entry after the samples. Receives the entry as `$implicit`. */
  readonly copyTemplate = input<TemplateRef<IconDetailSlotContext> | null>(null);

  protected readonly glyphSize = DETAIL_GLYPH_SIZE;
  protected readonly shown = computed(() => this.entries().slice(0, MAX_DETAIL_ENTRIES));
  protected readonly isComparison = computed(() => this.shown().length === MAX_DETAIL_ENTRIES);
  /** True when both compared entries share a normalized name, so the name-match note applies. */
  protected readonly isNameMatch = computed(() => {
    const [first, second] = this.shown();
    return !!second && normalizeIconName(first.name) === normalizeIconName(second.name);
  });
}
