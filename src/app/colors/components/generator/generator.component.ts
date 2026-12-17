import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DOCUMENT, UpperCasePipe } from '@angular/common';
import { Router } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { UtilService } from '../../../shared/services/util.service';
import { ContrastBadge } from '../../models/colors.model';
import { EXPORT_FORMATS, encodeScheme, ExportFormat, GeneratedScale, generateScheme, RoleToken } from '../../utils/palette-generator';
import { hexToRgb } from '../../utils/color-utils';
import { ReferencePaletteComponent } from '../reference-palette/reference-palette.component';
import { swatchBadges } from '../../utils/swatch-badges';

export interface GeneratorRow {
  /** Shade step (`500`) or role name (`text-primary`). */
  label: string;
  hex: string;
  rgbText: string;
  badges: ContrastBadge[];
}

export interface GeneratorFamily {
  name: string;
  rows: GeneratorRow[];
}

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-generator',
    templateUrl: './generator.component.html',
    styleUrls: ['./generator.component.scss'],
    imports: [UpperCasePipe, TuiButton, ReferencePaletteComponent]
})
export class GeneratorComponent {
  private util = inject(UtilService);
  private document = inject(DOCUMENT);
  private router = inject(Router);

  readonly formats = (Object.keys(EXPORT_FORMATS) as ExportFormat[]).map(key => ({ key, label: EXPORT_FORMATS[key].label }));

  scheme = signal(generateScheme());
  format = signal<ExportFormat>('android');

  families = computed<GeneratorFamily[]>(() => {
    const scheme = this.scheme();
    return [...scheme.families.map(toFamily), { name: 'Roles', rows: scheme.roles.map(toRoleRow) }];
  });

  exportFile = computed(() => EXPORT_FORMATS[this.format()]);
  exportText = computed(() => this.exportFile().text(this.scheme()));

  shuffle() {
    this.scheme.set(generateScheme());
  }

  /** Uses the picked color as the primary and derives the other families from it. */
  pickPrimary(hex: string) {
    this.scheme.set(generateScheme(Math.random, hex));
  }

  /** Opens the Palette screen with this scheme in the URL, so a refresh keeps it. */
  useInPalette() {
    this.router.navigate(['/palette'], { queryParams: { p: encodeScheme(this.scheme()) } });
  }

  selectFormat(format: ExportFormat) {
    this.format.set(format);
  }

  copy() {
    this.util.copyMessage(this.exportText());
  }

  /** Downloads one format without changing the preview selection. */
  download(format: ExportFormat) {
    const file = EXPORT_FORMATS[format];
    const text = file.text(this.scheme());
    const url = URL.createObjectURL(new Blob([text], { type: file.mimeType }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = file.fileName;
    link.click();
    URL.revokeObjectURL(url);
  }
}

function toFamily(scale: GeneratedScale): GeneratorFamily {
  return {
    name: scale.name,
    rows: scale.shades.map(shade => {
      const rgb = hexToRgb(shade.hex);
      return {
        label: String(shade.step),
        hex: shade.hex,
        rgbText: rgb ? `rgb(${rgb.join(', ')})` : '',
        badges: rgb ? swatchBadges(rgb) : []
      };
    })
  };
}

function toRoleRow(role: RoleToken): GeneratorRow {
  const rgb = hexToRgb(role.hex);
  return {
    label: role.name,
    hex: role.hex,
    rgbText: rgb ? `rgb(${rgb.join(', ')})` : '',
    badges: rgb ? swatchBadges(rgb) : []
  };
}
