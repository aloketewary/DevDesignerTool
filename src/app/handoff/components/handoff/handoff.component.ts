import { ChangeDetectionStrategy, Component, DOCUMENT, computed, effect, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiTitle } from '@taiga-ui/core';
import { decodeScheme } from '../../../colors/utils/palette-generator';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { FontLoaderService } from '../../../fonts/font/font-loader.service';
import { FontsData } from '../../../fonts/models/fonts-data';
import { uprightWeights } from '../../../kit/utils/project-kit';
import { contrastPairs } from '../../utils/contrast-pairs';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

/** Sizes shown in the typography specimen, in pixels. */
const SAMPLE_SIZES = [12, 14, 16, 20, 28, 40] as const;
const FIXED_ROLE_KEYS = new Set([
  'background', 'surface', 'border', 'text-disabled', 'text-secondary', 'text-primary',
  'primary-hover', 'primary-pressed', 'danger', 'danger-hover',
]);

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-handoff',
  host: { class: 'page' },
  templateUrl: './handoff.component.html',
  styleUrls: ['./handoff.component.scss'],
  imports: [PageHeaderComponent, StateMessageComponent, TranslatePipe, TuiButton, TuiTitle]
})
export class HandoffComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly uiService = inject(UiService);
  private readonly fontLoader = inject(FontLoaderService);
  private readonly util = inject(UtilService);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  protected readonly sizes = SAMPLE_SIZES;

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  /** Null when the link has no valid palette. The template then shows an empty state. */
  protected readonly scheme = computed(() => decodeScheme(this.params().get('p')));
  protected readonly familyName = computed(() => this.params().get('font') ?? '');

  /** Heading family from the link. Empty when headings use the body font. */
  protected readonly headingName = computed(() => {
    const heading = this.params().get('heading') ?? '';
    return heading !== this.familyName() ? heading : '';
  });
    protected readonly fonts = rxResource({
    stream: () => this.uiService.getFontsData(),
    defaultValue: [] as FontsData[]
  });
  protected readonly font = computed(() => this.fonts.value().find(font => font.family === this.familyName()) ?? null);
  protected readonly weights = computed(() => uprightWeights(this.font()?.variants ?? ['regular']));
  protected readonly fontStack = computed(() => {
    const family = this.familyName().replace(/"/g, '');
    return family ? `"${family}", sans-serif` : 'system-ui, sans-serif';
  });

  protected readonly headingFont = computed(() => this.fonts.value().find(font => font.family === this.headingName()) ?? null);
  protected readonly headingStack = computed(() => {
    const family = this.headingName().replace(/"/g, '');
    return family ? `"${family}", sans-serif` : this.fontStack();
  });

    /** Each role with its usage text. `on-<family>` roles share one note that names the family. */
  protected readonly roles = computed(() => (this.scheme()?.roles ?? []).map(role => {
    if (FIXED_ROLE_KEYS.has(role.name)) {
      return { name: role.name, hex: role.hex, usageKey: `HANDOFF.USE.${role.name}`, usageParams: undefined };
    }
    const family = role.name.replace(/^on-/, '');
    return { name: role.name, hex: role.hex, usageKey: 'HANDOFF.USE.ON_FAMILY', usageParams: { family } };
  }));

  /** Text and background pairs from the roles, with WCAG ratios. Empty when the link has no palette. */
  protected readonly contrast = computed(() => {
    const current = this.scheme();
    return current ? contrastPairs(current) : [];
  });

  constructor() {
    effect(() => {
      for (const font of [this.font(), this.headingFont()]) {
        if (font) {
          void this.fontLoader.load(font);
        }
      }
    });
  }

  copyHex(hex: string): void {
    this.util.copyMessage(hex);
  }

  copyFontStack(): void {
    this.util.copyMessage(`font-family: ${this.fontStack()};`);
  }

  copyHeadingStack(): void {
    this.util.copyMessage(`font-family: ${this.headingStack()};`);
  }

    copyLink(): void {
    const url = this.document.location.href;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => this.util.showMessage(this.translate.instant('HANDOFF.LINK_COPIED')),
        () => undefined
      );
    }
  }

  /** Opens the kit with the same palette and font, so editing continues from this sheet. */
  openKit(): void {
    void this.router.navigate(['/kit'], {
      queryParams: { p: this.params().get('p'), font: this.familyName() || null, heading: this.headingName() || null },
    });
  }
}
