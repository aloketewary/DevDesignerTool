import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TuiButton, TuiError } from '@taiga-ui/core';
import { TuiInputColor } from '@taiga-ui/kit';
import { catchError, map, of } from 'rxjs';
import { CopyRowsComponent } from '../../../shared/components/copy-rows/copy-rows.component';
import { UiService } from '../../../shared/services/ui.service';
import { colorFormats, nearestCssName, nearestShade, parseColor, PaletteShade, pastedColor } from '../../utils/color-tools';
import { needsLightText } from '../../utils/color-utils';

interface EyeDropperResult { sRGBHex: string }
declare global {
  interface Window { EyeDropper?: new () => { open(): Promise<EyeDropperResult> } }
}

const DEFAULT_COLOR = '#9575CD';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-color-inspector',
  templateUrl: './inspector.component.html',
  styleUrls: ['./inspector.component.scss'],
  imports: [FormsModule, TuiError, TuiInputColor, TuiButton, CopyRowsComponent, RouterLink]
})
export class InspectorComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private uiService = inject(UiService);

  /** The committed color. The text field may hold something half-typed or invalid. */
  hex = signal(parseColor(this.route.snapshot.queryParamMap.get('c') ?? '')?.hex ?? DEFAULT_COLOR);
  text = signal(this.hex());

  readonly canPickFromScreen = typeof window !== 'undefined' && 'EyeDropper' in window;

  invalid = computed(() => this.text().trim() !== '' && parseColor(this.text()) === null);
  formats = computed(() => colorFormats(this.hex()));
  onLightText = computed(() => {
    const parsed = parseColor(this.hex());
    return parsed ? needsLightText(parsed.rgb) : false;
  });
  cssName = computed(() => nearestCssName(this.hex()));

  /** Material shades for the "nearest in Material" hint. Failing to load them only hides that line. */
  private materialShades = rxResource({
    stream: () => this.uiService.getColorsData().pipe(
      map(groups => groups.flatMap(group => group.variations.map(v => ({ name: group.color, weight: v.weight, hex: v.hex })))),
      catchError(() => of([] as PaletteShade[]))
    ),
    defaultValue: [] as PaletteShade[]
  });
  nearestMaterial = computed(() => this.materialShades.hasValue() ? nearestShade(this.hex(), this.materialShades.value()) : null);

  constructor() {
    effect(() => {
      const c = this.hex().slice(1).toLowerCase();
      this.router.navigate([], { relativeTo: this.route, queryParams: { c }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }

  onText(value: string) {
    this.text.set(value);
    const parsed = parseColor(value);
    if (parsed) {
      this.hex.set(parsed.hex);
    }
  }

  /** Converts pasted rgb(), hsl(), oklch() or CSS names, which the hex field cannot take as typing. */
  onPaste(event: ClipboardEvent) {
    const hex = pastedColor(event);
    if (hex) {
      event.preventDefault();
      this.commit(hex);
    }
  }

  async pickFromScreen() {
    if (!window.EyeDropper) {
      return;
    }
    try {
      const result = await new window.EyeDropper().open();
      this.commit(result.sRGBHex);
    } catch {
      // the user dismissed the picker
    }
  }

  private commit(value: string) {
    const parsed = parseColor(value);
    if (parsed) {
      this.hex.set(parsed.hex);
      this.text.set(parsed.hex);
    }
  }
}
