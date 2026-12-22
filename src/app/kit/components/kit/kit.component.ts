import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { TuiSelect } from '@taiga-ui/kit';
import { SafeSvgPipe } from '../../../icons/safe-svg.pipe';
import { FontLoaderService } from '../../../fonts/font/font-loader.service';
import { FontsData } from '../../../fonts/models/fonts-data';
import { decodeScheme, encodeScheme, generateScheme, GeneratedScheme } from '../../../colors/utils/palette-generator';
import { ProjectService } from '../../../shared/services/project.service';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { downloadBlob } from '../../../shared/utils/download';
import { createZip } from '../../../shared/utils/zip';
import { suggestHeadings } from '../../utils/font-pairing';
import { buildProjectKit, KitFile, KitFont } from '../../utils/project-kit';
import { KitPreviewComponent } from '../kit-preview/kit-preview.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

/** Font used until the user picks another. Missing from the data, the kit falls back to system fonts. */
const DEFAULT_FAMILY = 'Roboto';
const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;
const KIT_FILE_NAME = 'dev-designer-kit.zip';

function toKitFont(font: FontsData | null): KitFont | null {
  return font
    ? { family: font.family, category: font.category, variants: font.variants, source: font.source, slug: font.slug }
    : null;
}
function stackOf(font: FontsData | null): string {
  return font ? `"${font.family.replace(/"/g, '')}", sans-serif` : 'system-ui, sans-serif';
}
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-kit',
  host: { class: 'page' },
  templateUrl: './kit.component.html',
  styleUrls: ['./kit.component.scss'],
  imports: [FormsModule, SafeSvgPipe, PageHeaderComponent, KitPreviewComponent, RouterLink, TranslatePipe, TuiButton, TuiInput, TuiSelect, TuiTextfield, TuiTitle]
})
export class KitComponent {
  private readonly uiService = inject(UiService);
  private readonly fontLoader = inject(FontLoaderService);
  private readonly util = inject(UtilService);
  private readonly route = inject(ActivatedRoute);
  private readonly project = inject(ProjectService);

  protected readonly fonts = rxResource({
    stream: () => this.uiService.getFontsData(),
    defaultValue: [] as FontsData[]
  });

  protected readonly familyNames = computed(() =>
    this.fonts.hasValue() ? this.fonts.value().map(font => font.family).sort((a, b) => a.localeCompare(b)) : []
  );

  /** Family name picked in the select. */
  /** Starts from the shared link when one is open (`?p=` palette, `?font=` family), then the saved project, then defaults. */
  protected readonly family = signal(
    this.route.snapshot.queryParamMap.get('font') ?? this.project.project().font ?? DEFAULT_FAMILY
  );
  protected readonly selectedFont = computed<FontsData | null>(() =>
    this.fonts.value().find(font => font.family === this.family()) ?? null
  );
  /** Optional heading family. Null means headings use the body font. */
  protected readonly headingFamily = signal<string | null>(
    this.route.snapshot.queryParamMap.get('heading') ?? this.project.project().headingFont
  );
  protected readonly headingFont = computed<FontsData | null>(() => {
    const family = this.headingFamily();
    return family && family !== this.family() ? this.fonts.value().find(font => font.family === family) ?? null : null;
  });
  /** Heading fonts that suit the chosen body font. */
  protected readonly pairings = computed(() => {
    const body = this.selectedFont();
    if (!body) {
      return [];
    }
    const catalog = this.fonts.value();
    return suggestHeadings(body, catalog)
      .map(family => catalog.find(font => font.family === family))
      .filter((font): font is FontsData => !!font);
  });
  private readonly kitFont = computed<KitFont | null>(() => toKitFont(this.selectedFont()));
  private readonly kitHeadingFont = computed<KitFont | null>(() => toKitFont(this.headingFont()));

  /** Icons kept in the project from the Icons screen. */
  protected readonly icons = computed(() => this.project.project().icons);
  protected readonly exportableCount = computed(() => this.icons().filter(icon => icon.exportable).length);

  protected readonly scheme = signal<GeneratedScheme>(
    decodeScheme(this.route.snapshot.queryParamMap.get('p')) ?? this.project.scheme() ?? generateScheme()
  );
  /** Query params that open the handoff sheet with the current colors and font. */
  protected readonly handoffParams = computed(() => ({
    p: encodeScheme(this.scheme()),
    font: this.family(),
    ...(this.headingFont() ? { heading: this.headingFont()!.family } : {})
  }));
  protected readonly hexInvalid = signal(false);
  /** Text in the color field: the current primary color, or what the user applied. */
  protected readonly hexText = linkedSignal(() => this.swatches()[0]?.hex ?? '');
  protected readonly swatches = computed(() =>
    this.scheme().families.map(scale => {
      const shade = scale.shades.find(item => item.step === 500) ?? scale.shades[0];
      return { name: scale.name, hex: shade.hex };
    })
  );

  protected readonly files = computed<KitFile[]>(() => buildProjectKit(this.scheme(), this.kitFont(), this.kitHeadingFont(), this.icons()));
  protected readonly cssText = computed(() => this.files().find(file => file.path === 'tokens/colors.css')?.text ?? '');
  protected readonly stackOf = stackOf;

  protected readonly fontStack = computed(() => stackOf(this.selectedFont()));

  /** Heading stack: the heading font when one is chosen, otherwise the body font. */
  protected readonly headingStack = computed(() => stackOf(this.headingFont() ?? this.selectedFont()));

  constructor() {
    // Loads the chosen fonts and the suggested headings so the specimen and the suggestions show real typefaces.
    effect(() => {
      const fonts = [this.selectedFont(), this.headingFont(), ...this.pairings()];
      fonts.forEach(font => {
        if (font) {
          void this.fontLoader.load(font);
        }
      });
    });
  }

  removeIcon(id: string): void {
    this.project.removeIcon(id);
  }

  onFamily(value: string): void {
    this.family.set(value);
    this.project.setFont(value);
  }

  /** Picks a heading font, or clears it (null) so headings use the body font. */
  onHeading(value: string | null): void {
    this.headingFamily.set(value);
    this.project.setFont(this.family());
    this.project.setHeadingFont(value);
  }

  /** Accepts `#RRGGBB` or `RRGGBB`. Anything else keeps the current scheme and shows an error. */
  applyHex(value: string): void {
    const match = HEX_PATTERN.exec(value.trim());
    if (!match) {
      this.hexInvalid.set(true);
      return;
    }
    this.hexInvalid.set(false);
    this.scheme.set(generateScheme(Math.random, `#${match[1]}`));
    this.hexText.set(`#${match[1]}`.toUpperCase());
    this.saveProject();
  }

  shuffle(): void {
    this.hexInvalid.set(false);
    this.scheme.set(generateScheme());
    this.saveProject();
  }

  /** Chosen colors and font become the project, so Palette, Handoff and the dashboard pick them up. */
  private saveProject(): void {
    this.project.setPalette(encodeScheme(this.scheme()));
    this.project.setFont(this.family());
    this.project.setHeadingFont(this.headingFamily());
  }

  download(): void {
    const archive = createZip(this.files().map(({ path, text }) => ({ path, text })));
    downloadBlob(archive, KIT_FILE_NAME);
  }

  copyCss(): void {
    this.util.copyMessage(this.cssText());
  }
}
