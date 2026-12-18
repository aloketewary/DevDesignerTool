import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiInput, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { TuiHeader } from '@taiga-ui/layout';
import { FontLoaderService } from '../../../fonts/font/font-loader.service';
import { FontsData } from '../../../fonts/models/fonts-data';
import { decodeScheme, encodeScheme, generateScheme, GeneratedScheme } from '../../../colors/utils/palette-generator';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { downloadBlob } from '../../../shared/utils/download';
import { createZip } from '../../../shared/utils/zip';
import { buildProjectKit, KitFile, KitFont } from '../../utils/project-kit';
import { KitPreviewComponent } from '../kit-preview/kit-preview.component';

/** Font used until the user picks another. Missing from the data, the kit falls back to system fonts. */
const DEFAULT_FAMILY = 'Roboto';
const HEX_PATTERN = /^#?([0-9a-f]{6})$/i;
const KIT_FILE_NAME = 'dev-designer-kit.zip';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-kit',
  templateUrl: './kit.component.html',
  styleUrls: ['./kit.component.scss'],
  imports: [KitPreviewComponent, RouterLink, TranslatePipe, TuiButton, TuiHeader, TuiInput, TuiTextfield, TuiTitle]
})
export class KitComponent {
  private readonly uiService = inject(UiService);
  private readonly fontLoader = inject(FontLoaderService);
  private readonly util = inject(UtilService);
  private readonly route = inject(ActivatedRoute);

  protected readonly fonts = rxResource({
    stream: () => this.uiService.getFontsData(),
    defaultValue: [] as FontsData[]
  });

  protected readonly fontOptions = computed(() =>
    [...this.fonts.value()].sort((a, b) => a.family.localeCompare(b.family))
  );

  /** Family name picked in the select. */
  /** Starts from the shared link when one is open (`?p=` palette, `?font=` family), otherwise random colors. */
  protected readonly family = signal(this.route.snapshot.queryParamMap.get('font') ?? DEFAULT_FAMILY);
  protected readonly selectedFont = computed<FontsData | null>(() =>
    this.fonts.value().find(font => font.family === this.family()) ?? null
  );
  private readonly kitFont = computed<KitFont | null>(() => {
    const font = this.selectedFont();
    return font ? { family: font.family, category: font.category, variants: font.variants } : null;
  });

  protected readonly scheme = signal<GeneratedScheme>(
    decodeScheme(this.route.snapshot.queryParamMap.get('p')) ?? generateScheme()
  );
  /** Query params that open the handoff sheet with the current colors and font. */
  protected readonly handoffParams = computed(() => ({ p: encodeScheme(this.scheme()), font: this.family() }));
  protected readonly hexInvalid = signal(false);
  protected readonly swatches = computed(() =>
    this.scheme().families.map(scale => {
      const shade = scale.shades.find(item => item.step === 500) ?? scale.shades[0];
      return { name: scale.name, hex: shade.hex };
    })
  );

  protected readonly files = computed<KitFile[]>(() => buildProjectKit(this.scheme(), this.kitFont()));
  protected readonly cssText = computed(() => this.files().find(file => file.path === 'tokens/colors.css')?.text ?? '');
  protected readonly fontStack = computed(() => {
    const font = this.selectedFont();
    return font ? `"${font.family.replace(/"/g, '')}", sans-serif` : 'system-ui, sans-serif';
  });

  constructor() {
    // Loads the chosen font's file so the specimen shows the real typeface.
    effect(() => {
      const font = this.selectedFont();
      if (font) {
        void this.fontLoader.load(font);
      }
    });
  }

  onFamily(value: string): void {
    this.family.set(value);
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
  }

  shuffle(): void {
    this.hexInvalid.set(false);
    this.scheme.set(generateScheme());
  }

  download(): void {
    const archive = createZip(this.files().map(({ path, text }) => ({ path, text })));
    downloadBlob(archive, KIT_FILE_NAME);
  }

  copyCss(): void {
    this.util.copyMessage(this.cssText());
  }
}
