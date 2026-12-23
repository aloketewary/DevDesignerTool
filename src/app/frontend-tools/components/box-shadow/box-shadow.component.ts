import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiSlider, TuiTextfield } from '@taiga-ui/core';
import { TuiSegmented } from '@taiga-ui/kit';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  boxShadowValue, DEFAULT_LAYER, formatShadow, MAX_LAYERS, parseBoxShadow, SHADOW_PRESETS, ShadowFormat, ShadowLayer,
} from '../../utils/box-shadow';

type NumberKey = 'x' | 'y' | 'blur' | 'spread';

interface SliderField {
  readonly key: NumberKey;
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

const FORMATS: readonly OutputFormat[] = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
];

const SURFACES = {
  light: { stage: '#f4f4f5', box: '#ffffff' },
  dark: { stage: '#18181b', box: '#27272a' },
} as const;

/** Builds a layered `box-shadow` with sliders and a live preview, and reads an existing one back in. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-box-shadow',
  host: { class: 'page' },
  templateUrl: './box-shadow.component.html',
  styleUrls: ['./box-shadow.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiSlider, TuiTextfield, TuiSegmented, CodeOutputComponent],
})
export class BoxShadowComponent {
  protected readonly presets = SHADOW_PRESETS;
  protected readonly formats = FORMATS;
  protected readonly maxLayers = MAX_LAYERS;
  protected readonly fields: readonly SliderField[] = [
    { key: 'x', label: 'Horizontal offset', min: -100, max: 100 },
    { key: 'y', label: 'Vertical offset', min: -100, max: 100 },
    { key: 'blur', label: 'Blur', min: 0, max: 120 },
    { key: 'spread', label: 'Spread', min: -60, max: 60 },
  ];

  protected readonly layers = signal<readonly ShadowLayer[]>(SHADOW_PRESETS[0].layers);
  protected readonly format = signal<ShadowFormat>('css');
  protected readonly dark = signal(false);
  protected readonly radius = signal(16);
  protected readonly source = signal('');
  protected readonly sourceFailed = signal(false);

  protected readonly output = computed(() => formatShadow(this.layers(), this.format()));
  protected readonly previewShadow = computed(() => boxShadowValue(this.layers()));
  protected readonly stage = computed(() => SURFACES[this.dark() ? 'dark' : 'light']);

  protected setNumber(index: number, key: NumberKey, event: Event): void {
    this.patch(index, { [key]: (event.target as HTMLInputElement).valueAsNumber });
  }

  protected setColor(index: number, event: Event): void {
    this.patch(index, { color: (event.target as HTMLInputElement).value.toUpperCase() });
  }

  protected setAlpha(index: number, event: Event): void {
    this.patch(index, { alpha: (event.target as HTMLInputElement).valueAsNumber / 100 });
  }

  protected toggleInset(index: number): void {
    this.patch(index, { inset: !this.layers()[index].inset });
  }

  protected percent(alpha: number): number {
    return Math.round(alpha * 100);
  }

  protected addLayer(): void {
    if (this.layers().length < MAX_LAYERS) {
      this.layers.update(list => [...list, DEFAULT_LAYER]);
    }
  }

  protected removeLayer(index: number): void {
    this.layers.update(list => list.filter((_, at) => at !== index));
  }

  protected usePreset(layers: readonly ShadowLayer[]): void {
    this.layers.set(layers);
  }

  protected setRadius(event: Event): void {
    this.radius.set((event.target as HTMLInputElement).valueAsNumber);
  }

  protected pickFormat(id: string): void {
    this.format.set(id as ShadowFormat);
  }

  protected loadSource(): void {
    const layers = parseBoxShadow(this.source());
    this.sourceFailed.set(layers === null);
    if (layers) {
      this.layers.set(layers);
    }
  }

  private patch(index: number, change: Partial<ShadowLayer>): void {
    this.layers.update(list => list.map((item, at) => (at === index ? { ...item, ...change } : item)));
  }
}
