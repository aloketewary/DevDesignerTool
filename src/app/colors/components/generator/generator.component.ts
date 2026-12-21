import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { DOCUMENT, UpperCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { TuiInputColor, TuiSegmented } from '@taiga-ui/kit';
import { ProjectService } from '../../../shared/services/project.service';
import { UtilService } from '../../../shared/services/util.service';
import { ContrastBadge } from '../../models/colors.model';
import { EXPORT_FORMATS, encodeScheme, ExportFormat, GeneratedScale, generateScheme, RoleToken } from '../../utils/palette-generator';
import { hexToRgb } from '../../utils/color-utils';
import { parseColor, pastedColor } from '../../utils/color-tools';
import { extractPalette, readImagePixels } from '../../utils/image-palette';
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
    imports: [FormsModule, UpperCasePipe, ReferencePaletteComponent, TuiButton, TuiInputColor, TuiSegmented]
})
export class GeneratorComponent {
  private util = inject(UtilService);
  private document = inject(DOCUMENT);
  private router = inject(Router);
  private project = inject(ProjectService);

  readonly formats = (Object.keys(EXPORT_FORMATS) as ExportFormat[]).map(key => ({ key, label: EXPORT_FORMATS[key].label }));

  scheme = signal(generateScheme());
  format = signal<ExportFormat>('android');
  formatIndex = computed(() => this.formats.findIndex(option => option.key === this.format()));

  families = computed<GeneratorFamily[]>(() => {
    const scheme = this.scheme();
    return [...scheme.families.map(toFamily), { name: 'Roles', rows: scheme.roles.map(toRoleRow) }];
  });

  exportFile = computed(() => EXPORT_FORMATS[this.format()]);
  exportText = computed(() => this.exportFile().text(this.scheme()));

  /** The 500 shade of the Primary scale, shown in the brand field. */
  private readonly primaryHex = computed(() => {
    const shades = this.scheme().families[0]?.shades ?? [];
    return (shades.find(shade => shade.step === 500) ?? shades[0])?.hex ?? '#3340FF';
  });
  /** Text in the brand field. It follows the scheme (shuffle, picker) until the user types. */
  brandText = linkedSignal(() => this.primaryHex());
  brandInvalid = signal(false);

  /** Last brand color the scheme was built from, so a blur without an edit does not reshuffle the other families. */
  private appliedBrand: string | null = null;

  /** Dominant colors of the image the user chose. They are read in this browser and the file is never uploaded. */
  imageColors = signal<string[]>([]);
  imageError = signal(false);

  /** Reads the chosen image, offers its dominant colors and builds the scheme around the first one. */
  async onImage(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    try {
      const colors = extractPalette(await readImagePixels(file));
      if (colors.length === 0) {
        throw new Error('No visible pixels');
      }
      this.imageError.set(false);
      this.imageColors.set(colors);
      this.applyBrand(colors[0]);
    } catch {
      this.imageColors.set([]);
      this.imageError.set(true);
    }
  }

  shuffle() {
    this.appliedBrand = null;
    this.brandInvalid.set(false);
    this.scheme.set(generateScheme());
  }

  /** Keeps the typed text. A complete hex, from the swatch picker or typing, builds the scheme straight away. */
  onBrandInput(value: string) {
    this.brandText.set(value);
    if (/^#[0-9a-f]{6}$/i.test(value)) {
      this.applyBrand(value);
    }
  }

  /** Converts pasted rgb(), hsl(), oklch() or CSS names, which the hex field cannot take as typing. */
  onBrandPaste(event: ClipboardEvent) {
    const hex = pastedColor(event);
    if (hex) {
      event.preventDefault();
      this.applyBrand(hex);
    }
  }

  /** Builds the scheme around a typed or picked brand color. An unreadable value marks the field invalid. */
  applyBrand(value: string) {
    const parsed = parseColor(value);
    if (!value.trim() || !parsed) {
      this.brandInvalid.set(value.trim() !== '');
      return;
    }
    this.brandInvalid.set(false);
    if (parsed.hex !== this.appliedBrand) {
      this.appliedBrand = parsed.hex;
      this.pickPrimary(parsed.hex);
    }
    this.brandText.set(parsed.hex);
  }

  /** Uses the picked color as the primary and derives the other families from it. */
  pickPrimary(hex: string) {
    this.scheme.set(generateScheme(Math.random, hex));
  }

  /** Opens the Palette screen with this scheme in the URL, so a refresh keeps it. */
  useInPalette() {
    const palette = encodeScheme(this.scheme());
    this.project.setPalette(palette);
    this.router.navigate(['/palette'], { queryParams: { p: palette } });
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
