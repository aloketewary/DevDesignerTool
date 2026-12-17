
import { animate, style, transition, trigger } from '@angular/animations';
import { ChangeDetectionStrategy, Component, computed, HostListener, OnDestroy, OnInit, signal } from '@angular/core';

import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { ColorsModel, ColorVariation } from '../../models/colors.model';
import { contrastRatio, hexToRgb, needsLightText, rgbToCmyk, wcagLevel } from '../../utils/color-utils';
import { NgFor, NgClass, NgIf, UpperCasePipe, TitleCasePipe } from '@angular/common';
import { ExtendedModule } from '@angular/flex-layout/extended';
import { MatIcon } from '@angular/material/icon';
import { MatIconButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';

export interface ColorCopyRow {
  label: string;
  value: string;
}

export interface ColorSelection {
  name: string;
  variation: ColorVariation;
}

export interface ContrastInfo {
  background: string;
  ratio: string;
  level: string;
  textColor: string;
}

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-colors',
    templateUrl: './colors.component.html',
    styleUrls: ['./colors.component.scss'],
    animations: [
        trigger('enterAnimation', [
            transition('void => *', [
                // 'From' styles
                style({
                    opacity: 0.2,
                }),
                animate('1000ms ease-in')
            ]),
            // :LEAVE TRANSITION
            // 2 - Uncomment this to apply the leave transition
            // transition('* => void', [
            //   animate('1000ms ease-in-out',
            //     style({
            //       opacity: 0.2,
            //       // transform: 'translateX(100%)'
            //     })
            //   )
            // ]),
        ])
    ],
    imports: [NgFor, NgClass, ExtendedModule, NgIf, MatIcon, MatIconButton, UpperCasePipe, TitleCasePipe, TranslatePipe]
})
export class ColorsComponent implements OnInit, OnDestroy {
  materialColors = signal<Array<ColorsModel>>([]);
  selection = signal<ColorSelection | null>(null);
  copyRows = computed(() => this.buildCopyRows(this.selection()));
  contrast = computed(() => this.buildContrast(this.selection()));
  copiedLabel = signal<string | null>(null);
  private copiedTimer: ReturnType<typeof setTimeout>;

  constructor(
    private uiService: UiService,
    public utilService: UtilService
  ) {
  }

  ngOnInit() {
    this.uiService.getColorsData().subscribe((_colorData) => {
      _colorData.forEach(color => color.variations.forEach(variation => {
        const rgb = hexToRgb(variation.hex);
        variation.isDark = rgb ? needsLightText(rgb) : false;
      }));
      this.materialColors.set(_colorData);
    });
  }

  cardClicked(name: string, variation: ColorVariation) {
    this.selection.set({ name, variation });
  }

  @HostListener('document:keydown.escape')
  clearSelection() {
    this.selection.set(null);
  }

  copyToClipboard(row: ColorCopyRow) {
    this.utilService.copyMessage(row.value);
    this.copiedLabel.set(row.label);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copiedLabel.set(null), 1500);
  }

  ngOnDestroy() {
    clearTimeout(this.copiedTimer);
  }

  trackByHex(_index: number, col: ColorVariation) {
    return col.hex;
  }

  private buildCopyRows(selection: ColorSelection | null): Array<ColorCopyRow> {
    if (!selection) {
      return [];
    }
    const { name, variation } = selection;
    const rgb = hexToRgb(variation.hex);
    if (!rgb) {
      return [{ label: 'HEX', value: variation.hex }];
    }
    const [r, g, b] = rgb;
    const cmyk = rgbToCmyk(rgb).map(v => v.toFixed(3)).join(', ');
    const [fr, fg, fb] = rgb.map(v => (v / 255).toFixed(3));
    const resourceName = `${name.trim().toLowerCase().replace(/\s+/g, '_')}_${variation.weight}`;
    return [
      { label: 'HEX', value: variation.hex.toUpperCase() },
      { label: 'RGB', value: `rgb(${r}, ${g}, ${b})` },
      { label: 'CMYK', value: cmyk },
      { label: 'CSS Background Color', value: `background-color: rgba(${r}, ${g}, ${b}, 1);` },
      { label: 'Swift UIColor', value: `UIColor(red: ${fr}, green: ${fg}, blue: ${fb}, alpha: 1.0)` },
      { label: 'Android XML', value: `<color name="${resourceName}">${variation.hex.toUpperCase()}</color>` },
      { label: 'Materialize css (background color)', value: this.getMaterializeCssText(selection, true) },
      { label: 'Materialize css (text color)', value: this.getMaterializeCssText(selection, false) }
    ];
  }

  private buildContrast(selection: ColorSelection | null): Array<ContrastInfo> {
    const rgb = selection && hexToRgb(selection.variation.hex);
    if (!rgb) {
      return [];
    }
    return [
      { background: 'White text', textColor: '#ffffff', rgb: [255, 255, 255] as [number, number, number] },
      { background: 'Black text', textColor: '#000000', rgb: [0, 0, 0] as [number, number, number] }
    ].map(({ background, textColor, rgb: text }) => {
      const ratio = contrastRatio(rgb, text);
      return { background, textColor, ratio: `${ratio.toFixed(2)}:1`, level: wcagLevel(ratio) };
    });
  }

  private getMaterializeCssText(selection: ColorSelection, isBackGround: boolean): string {
    const shade = this.getMaterializeShade(selection.variation.weight);
    if (shade === null) {
      return '';
    }
    const name = selection.name.trim().toLowerCase().replace(/\s+/g, '-');
    if (isBackGround) {
      return shade ? `${name} ${shade}` : name;
    }
    return shade ? `${name}-text text-${shade}` : `${name}-text`;
  }

  // Materialize shades map to Material weights: lighten-5 (50) .. lighten-1 (400), base (500), darken-1 (600) .. darken-4 (900).
  private getMaterializeShade(weight: number): string | null {
    const shades: Record<number, string> = {
      50: 'lighten-5', 100: 'lighten-4', 200: 'lighten-3', 300: 'lighten-2', 400: 'lighten-1',
      500: '', 600: 'darken-1', 700: 'darken-2', 800: 'darken-3', 900: 'darken-4'
    };
    const shade = shades[weight];
    return shade === undefined ? null : shade;
  }
}
