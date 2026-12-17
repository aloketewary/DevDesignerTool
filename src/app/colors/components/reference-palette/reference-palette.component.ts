import { ChangeDetectionStrategy, Component, computed, HostListener, signal, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CopyRowsComponent } from '../../../shared/components/copy-rows/copy-rows.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { UiService } from '../../../shared/services/ui.service';
import { ColorsModel, ColorVariation } from '../../models/colors.model';
import { colorFormats } from '../../utils/color-tools';
import { hexToRgb, needsLightText } from '../../utils/color-utils';
import { swatchBadges } from '../../utils/swatch-badges';
import { NgClass, UpperCasePipe } from '@angular/common';
import { TuiButton } from '@taiga-ui/core';

export interface ColorCopyRow {
  label: string;
  value: string;
}

export interface ColorSelection {
  name: string;
  variation: ColorVariation;
}

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-reference-palette',
    templateUrl: './reference-palette.component.html',
    styleUrls: ['./reference-palette.component.scss'],
    imports: [NgClass, TuiButton, UpperCasePipe, SkeletonComponent, StateMessageComponent, CopyRowsComponent]
})
export class ReferencePaletteComponent {
  private uiService = inject(UiService);

  colors = rxResource({
    stream: () => this.uiService.getPaletteData().pipe(map(groups => annotateSwatches(groups))),
    defaultValue: [] as ColorsModel[]
  });

  selection = signal<ColorSelection | null>(null);
  copyRows = computed(() => this.buildCopyRows(this.selection()));


  cardClicked(name: string, variation: ColorVariation) {
    this.selection.set({ name, variation });
  }

  @HostListener('document:keydown.escape')
  clearSelection() {
    this.selection.set(null);
  }

  trackByWeight(_index: number, col: ColorVariation) {
    return col.weight;
  }

  private buildCopyRows(selection: ColorSelection | null): Array<ColorCopyRow> {
    if (!selection) {
      return [];
    }
    const { name, variation } = selection;
    const hex = variation.hex.toUpperCase();
    const formats = colorFormats(hex);
    const format = (label: string) => formats.find(entry => entry.label === label)?.value ?? '';
    const token = `${name.trim().toLowerCase().replace(/\s+/g, '-')}-${variation.weight}`;

    return [
      { label: 'HEX', value: hex },
      { label: 'RGB', value: format('RGB') },
      { label: 'HSL', value: format('HSL') },
      { label: 'CSS custom property', value: `--color-${token}: ${hex};` },
      { label: 'SCSS variable', value: `$color-${token}: ${hex};` }
    ];
  }
}

/** Adds the step label, RGB text, text-color flag and WCAG badges to each shade at load time. */
function annotateSwatches(groups: ColorsModel[]): ColorsModel[] {
  groups.forEach(group => {
    const prefix = group.color.trim().charAt(0).toUpperCase();
    group.variations.forEach(variation => {
      const rgb = hexToRgb(variation.hex);
      variation.isDark = rgb ? needsLightText(rgb) : false;
      variation.label = `${prefix}${variation.weight}`;
      variation.rgbText = rgb ? `rgb(${rgb.join(', ')})` : '';
      variation.badges = rgb ? swatchBadges(rgb) : [];
    });
  });
  return groups;
}
