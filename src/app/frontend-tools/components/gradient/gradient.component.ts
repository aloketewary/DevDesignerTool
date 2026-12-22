import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TuiButton, TuiSlider } from '@taiga-ui/core';
import { TuiSegmented } from '@taiga-ui/kit';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  addStop, formatGradient, GRADIENT_PRESETS, GradientFormat, gradientValue, GradientKind, GradientPreset, GradientShape, GradientSpace,
  GradientSpec, GradientStop, MAX_STOPS, MIN_STOPS,
} from '../../utils/gradient';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';

const KINDS: readonly { readonly id: GradientKind; readonly label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'radial', label: 'Radial' },
  { id: 'conic', label: 'Conic' },
];
const SHAPES: readonly GradientShape[] = ['circle', 'ellipse'];
const SPACES: readonly { readonly id: GradientSpace; readonly label: string }[] = [
  { id: 'srgb', label: 'sRGB' },
  { id: 'oklch', label: 'OKLCH' },
];
const FORMATS: readonly OutputFormat[] = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
];
/** Drawn under the gradient so a see-through stop is visible. */
const CHECKER = 'repeating-conic-gradient(#8884 0% 25%, transparent 0% 50%) 50% / 20px 20px';

/** Builds a linear, radial or conic gradient from color stops, with a live preview. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-gradient',
  host: { class: 'page' },
  templateUrl: './gradient.component.html',
  styleUrls: ['./gradient.component.scss'],
  imports: [PageHeaderComponent, TuiButton, TuiSlider, TuiSegmented, CodeOutputComponent],
})
export class GradientComponent {
  protected readonly presets = GRADIENT_PRESETS;
  protected readonly kinds = KINDS;
  protected readonly shapes = SHAPES;
  protected readonly spaces = SPACES;
  protected readonly formats = FORMATS;
  protected readonly minStops = MIN_STOPS;
  protected readonly maxStops = MAX_STOPS;

  protected readonly spec = signal<GradientSpec>(GRADIENT_PRESETS[0].spec);
  protected readonly format = signal<GradientFormat>('css');

  protected readonly output = computed(() => formatGradient(this.spec(), this.format()));
  protected readonly background = computed(() => `${gradientValue(this.spec())}, ${CHECKER}`);
  protected readonly hasAngle = computed(() => this.spec().kind !== 'radial');

  protected kindIndex(): number {
    return KINDS.findIndex(item => item.id === this.spec().kind);
  }

  protected spaceIndex(): number {
    return SPACES.findIndex(item => item.id === this.spec().space);
  }

  protected shapeIndex(): number {
    return SHAPES.indexOf(this.spec().shape);
  }

  protected setKind(index: number): void {
    this.change({ kind: KINDS[index].id });
  }

  protected setShape(index: number): void {
    this.change({ shape: SHAPES[index] });
  }

  protected setSpace(index: number): void {
    this.change({ space: SPACES[index].id });
  }

  protected setAngle(event: Event): void {
    this.change({ angle: (event.target as HTMLInputElement).valueAsNumber });
  }

  protected setPosition(index: number, event: Event): void {
    this.patchStop(index, { position: (event.target as HTMLInputElement).valueAsNumber });
  }

  protected setAlpha(index: number, event: Event): void {
    this.patchStop(index, { alpha: (event.target as HTMLInputElement).valueAsNumber / 100 });
  }

  protected setColor(index: number, event: Event): void {
    this.patchStop(index, { color: (event.target as HTMLInputElement).value.toUpperCase() });
  }

  protected percent(alpha: number): number {
    return Math.round(alpha * 100);
  }

  protected add(): void {
    this.change({ stops: addStop(this.spec().stops) });
  }

  protected remove(index: number): void {
    if (this.spec().stops.length > MIN_STOPS) {
      this.change({ stops: this.spec().stops.filter((_, at) => at !== index) });
    }
  }

  protected usePreset(preset: GradientPreset): void {
    this.spec.set(preset.spec);
  }

  protected pickFormat(id: string): void {
    this.format.set(id as GradientFormat);
  }

  private patchStop(index: number, change: Partial<GradientStop>): void {
    this.change({ stops: this.spec().stops.map((item, at) => (at === index ? { ...item, ...change } : item)) });
  }

  private change(change: Partial<GradientSpec>): void {
    this.spec.update(current => ({ ...current, ...change }));
  }
}
