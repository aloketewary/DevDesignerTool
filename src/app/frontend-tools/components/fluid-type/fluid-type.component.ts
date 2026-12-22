import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiInput, TuiSlider, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  DEFAULT_SCALE, fluidClamp, fluidError, fluidScale, fluidWarning, ScaleOptions, scaleCss, ScaleStep, sizeAt,
} from '../../utils/fluid-type';
import { CodeOutputComponent } from '../code-output/code-output.component';

type OptionKey = keyof ScaleOptions;

interface OptionField {
  readonly key: OptionKey;
  readonly label: string;
  readonly step: string;
}

interface Row extends ScaleStep {
  /** The size in px at the preview viewport. */
  readonly resolved: number;
}

/** Calculates `clamp()` font sizes that grow with the viewport, for one size and for a whole type scale. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-fluid-type',
  host: { class: 'page' },
  templateUrl: './fluid-type.component.html',
  styleUrls: ['./fluid-type.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiInput, TuiSlider, TuiTextfield, CodeOutputComponent],
})
export class FluidTypeComponent {
  protected readonly fields: readonly OptionField[] = [
    { key: 'minSize', label: 'Smallest size (px)', step: '0.5' },
    { key: 'maxSize', label: 'Largest size (px)', step: '0.5' },
    { key: 'minViewport', label: 'Viewport where it starts (px)', step: '10' },
    { key: 'maxViewport', label: 'Viewport where it stops (px)', step: '10' },
    { key: 'minRatio', label: 'Scale ratio, small screens', step: '0.01' },
    { key: 'maxRatio', label: 'Scale ratio, large screens', step: '0.01' },
    { key: 'root', label: 'Root size (px per rem)', step: '1' },
  ];

  protected readonly options = signal<ScaleOptions>(DEFAULT_SCALE);
  protected readonly viewport = signal(800);

  protected readonly error = computed(() => fluidError(this.options()) ?? (this.ratiosValid() ? null : 'Both scale ratios must be numbers above 0.'));
  protected readonly warning = computed(() => (this.error() ? null : fluidWarning(this.options())));
  protected readonly base = computed(() => (this.error() ? '' : fluidClamp(this.options())));
  protected readonly rows = computed<readonly Row[]>(() =>
    this.error() || !this.ratiosValid()
      ? []
      : fluidScale(this.options()).map(step => ({ ...step, resolved: sizeAt({ ...this.options(), minSize: step.minSize, maxSize: step.maxSize }, this.viewport()) }))
  );
  protected readonly css = computed(() => (this.rows().length ? scaleCss(this.rows()) : ''));

  protected set(key: OptionKey, value: unknown): void {
    this.options.update(current => ({ ...current, [key]: Number(value) }));
  }

  protected setViewport(event: Event): void {
    this.viewport.set((event.target as HTMLInputElement).valueAsNumber);
  }

  protected pixels(value: number): string {
    return `${Math.round(value * 100) / 100}px`;
  }

  protected ratiosValid(): boolean {
    const { minRatio, maxRatio } = this.options();
    return minRatio > 0 && maxRatio > 0 && Number.isFinite(minRatio) && Number.isFinite(maxRatio);
  }
}
