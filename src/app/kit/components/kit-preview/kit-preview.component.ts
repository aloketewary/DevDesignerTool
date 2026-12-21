import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton } from '@taiga-ui/core';
import { GeneratedScheme } from '../../../colors/utils/palette-generator';
import { ThemeMode, themeStyle } from '../../../colors/utils/theme-vars';

/** Brand families with a `--c-<family>-500` fill and an `--c-on-<family>` label color. */
const LABEL_FAMILIES = ['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'info', 'neutral'] as const;

/**
 * Sample screen drawn only with the palette's variables. The app's own theme does not apply inside,
 * so the preview shows how the generated colors look in a layout.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-kit-preview',
  templateUrl: './kit-preview.component.html',
  styleUrls: ['./kit-preview.component.scss'],
  imports: [TranslatePipe, TuiButton]
})
export class KitPreviewComponent {
  readonly scheme = input.required<GeneratedScheme>();
  /** Family name from the kit's font picker. Null or empty uses system fonts. */
  readonly fontFamily = input<string | null>(null);

  /** Optional heading family. Null or empty keeps headings in the body font. */
  readonly headingFamily = input<string | null>(null);
  protected readonly mode = signal<ThemeMode>('light');
  protected readonly labelFamilies = LABEL_FAMILIES;
  protected readonly variables = computed(() => themeStyle(this.scheme(), this.mode()));
  protected readonly fontStack = computed(() => {
    const family = (this.fontFamily() ?? '').replace(/"/g, '');
    return family ? `"${family}", sans-serif` : 'system-ui, sans-serif';
  });

  protected readonly headingStack = computed(() => {
    const family = (this.headingFamily() ?? '').replace(/"/g, '');
    return family ? `"${family}", sans-serif` : this.fontStack();
  });
  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
  }
}
