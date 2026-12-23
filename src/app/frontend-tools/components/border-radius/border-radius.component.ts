import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TuiButton, TuiSlider } from '@taiga-ui/core';
import { TuiSegmented } from '@taiga-ui/kit';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  CORNER_NAMES, Corners, fitUnit, formatRadius, RADIUS_MAX, RADIUS_PRESETS, RadiusAxis, RadiusFormat, RadiusPreset, radiusValue, RadiusUnit,
  setCorner,
} from '../../utils/border-radius';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';

const UNITS: readonly RadiusUnit[] = ['px', '%'];

const FORMATS: readonly OutputFormat[] = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
];

/** Shapes a box with four corners that each take a horizontal and a vertical radius. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-border-radius',
  host: { class: 'page' },
  templateUrl: './border-radius.component.html',
  styleUrls: ['./border-radius.component.scss'],
  imports: [PageHeaderComponent, TuiButton, TuiSlider, TuiSegmented, CodeOutputComponent],
})
export class BorderRadiusComponent {
  protected readonly presets = RADIUS_PRESETS;
  protected readonly units = UNITS;
  protected readonly formats = FORMATS;
  protected readonly names = CORNER_NAMES;
  protected readonly axes: readonly { readonly key: RadiusAxis; readonly label: string }[] = [
    { key: 'h', label: 'Horizontal' },
    { key: 'v', label: 'Vertical' },
  ];

  protected readonly corners = signal<Corners>(RADIUS_PRESETS[1].corners);
  protected readonly unit = signal<RadiusUnit>('px');
  protected readonly linkCorners = signal(true);
  protected readonly linkAxes = signal(true);
  protected readonly format = signal<RadiusFormat>('css');

  protected readonly max = computed(() => RADIUS_MAX[this.unit()]);
  protected readonly value = computed(() => radiusValue(this.corners(), this.unit()));
  protected readonly output = computed(() => formatRadius(this.corners(), this.unit(), this.format()));

  protected set(index: number, axis: RadiusAxis, event: Event): void {
    const value = (event.target as HTMLInputElement).valueAsNumber;
    this.corners.update(current => setCorner(current, index, axis, value, this.linkCorners(), this.linkAxes(), this.unit()));
  }

  protected setUnit(index: number): void {
    this.unit.set(UNITS[index]);
    this.corners.update(current => fitUnit(current, this.unit()));
  }

  protected usePreset(preset: RadiusPreset): void {
    this.unit.set(preset.unit);
    this.corners.set(preset.corners);
  }

  protected pickFormat(id: string): void {
    this.format.set(id as RadiusFormat);
  }
}
