import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiSlider, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  AUTO_ITEM, columnsValue, DEFAULT_GRID, formatGrid, GRID_PRESETS, GridAlign, GridFill, GridFormat, GridItem, GridMode, GridPreset,
  GridSpec, MAX_GRID_ITEMS, MAX_TRACKS, parseTracks, placementValue, Track, tracksValue,
} from '../../utils/grid';
import { ChoiceGroupComponent, ChoiceOption } from '../choice-group/choice-group.component';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';

type Axis = 'columns' | 'rows';
type PlacementKey = keyof GridItem;

const MODES: readonly ChoiceOption[] = [{ id: 'fixed', label: 'Fixed tracks' }, { id: 'responsive', label: 'Responsive' }];
const FILLS: readonly ChoiceOption[] = [{ id: 'auto-fit', label: 'auto-fit' }, { id: 'auto-fill', label: 'auto-fill' }];
const ALIGNS: readonly ChoiceOption[] = [
  { id: 'stretch', label: 'Stretch' }, { id: 'start', label: 'Start' }, { id: 'center', label: 'Center' }, { id: 'end', label: 'End' },
];
const FORMATS: readonly OutputFormat[] = [{ id: 'css', label: 'CSS' }, { id: 'tailwind', label: 'Tailwind' }];
const TRACK_HELP = 'Use px, %, fr, auto, min-content, max-content or repeat(n, size). minmax() is not supported here; Responsive mode writes it for you.';
const MAX_ROWS = 8;

interface PlacementField {
  readonly key: PlacementKey;
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

/** Lays out a CSS grid from track lists, gaps and item placement, and writes the CSS or Tailwind classes. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-grid-builder',
  host: { class: 'page' },
  templateUrl: './grid-builder.component.html',
  styleUrls: ['./grid-builder.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiSlider, TuiTextfield, ChoiceGroupComponent, CodeOutputComponent],
})
export class GridBuilderComponent {
  protected readonly presets = GRID_PRESETS;
  protected readonly modes = MODES;
  protected readonly fills = FILLS;
  protected readonly aligns = ALIGNS;
  protected readonly formats = FORMATS;
  protected readonly maxItems = MAX_GRID_ITEMS;
  protected readonly maxTracks = MAX_TRACKS;
  protected readonly maxRows = MAX_ROWS;
  protected readonly trackHelp = TRACK_HELP;
  protected readonly placementFields: readonly PlacementField[] = [
    { key: 'colStart', label: 'Column start', min: 0, max: MAX_TRACKS },
    { key: 'colSpan', label: 'Column span', min: 1, max: MAX_TRACKS },
    { key: 'rowStart', label: 'Row start', min: 0, max: MAX_ROWS },
    { key: 'rowSpan', label: 'Row span', min: 1, max: MAX_ROWS },
  ];

  protected readonly spec = signal<GridSpec>(DEFAULT_GRID);
  protected readonly columnsText = signal(tracksValue(DEFAULT_GRID.columns));
  protected readonly rowsText = signal('');
  protected readonly columnsInvalid = signal(false);
  protected readonly rowsInvalid = signal(false);
  protected readonly selected = signal(0);
  protected readonly format = signal<GridFormat>('css');

  protected readonly output = computed(() => formatGrid(this.spec(), this.format()));
  protected readonly template = computed(() => columnsValue(this.spec()));
  protected readonly rowTemplate = computed(() => (this.spec().mode === 'fixed' ? tracksValue(this.spec().rows) : ''));
  /** One faint cell per track crossing, only when the rows are fixed so the cells line up with the tracks. */
  protected readonly cells = computed<readonly number[]>(() => {
    const { mode, columns, rows } = this.spec();
    return mode === 'fixed' && rows.length > 0 ? Array.from({ length: columns.length * rows.length }, (_, index) => index) : [];
  });
  protected readonly item = computed<GridItem>(() => this.spec().items[this.selected()] ?? AUTO_ITEM);
  protected readonly itemChoices = computed<readonly ChoiceOption[]>(() =>
    this.spec().items.map((_, index) => ({ id: String(index), label: String(index + 1) }))
  );

  protected change(change: Partial<GridSpec>): void {
    this.spec.update(current => ({ ...current, ...change }));
  }

  protected setMode(id: string): void {
    this.change({ mode: id as GridMode });
  }

  protected setFill(id: string): void {
    this.change({ fill: id as GridFill });
  }

  protected setAlign(key: 'justifyItems' | 'alignItems', id: string): void {
    this.change({ [key]: id as GridAlign });
  }

  protected setNumber(key: 'minWidth' | 'columnGap' | 'rowGap', event: Event): void {
    this.change({ [key]: (event.target as HTMLInputElement).valueAsNumber });
  }

  protected setTracks(axis: Axis, text: string): void {
    const tracks = parseTracks(text);
    (axis === 'columns' ? this.columnsText : this.rowsText).set(text);
    (axis === 'columns' ? this.columnsInvalid : this.rowsInvalid).set(tracks === null);
    if (tracks) {
      this.change({ [axis]: tracks });
    }
  }

  /** Replaces the tracks of one axis with that many equal `1fr` tracks. */
  protected setCount(axis: Axis, event: Event): void {
    const count = (event.target as HTMLInputElement).valueAsNumber;
    const tracks: Track[] = Array.from({ length: count }, () => ({ size: 1, unit: 'fr' }));
    (axis === 'columns' ? this.columnsText : this.rowsText).set(tracksValue(tracks));
    (axis === 'columns' ? this.columnsInvalid : this.rowsInvalid).set(false);
    this.change({ [axis]: tracks });
  }

  protected setItemCount(event: Event): void {
    const count = (event.target as HTMLInputElement).valueAsNumber;
    const items = Array.from({ length: count }, (_, index) => this.spec().items[index] ?? AUTO_ITEM);
    this.change({ items });
    this.selected.update(index => Math.min(index, count - 1));
  }

  protected select(id: string): void {
    this.selected.set(Number(id));
  }

  protected setPlacement(key: PlacementKey, event: Event): void {
    const at = this.selected();
    const value = (event.target as HTMLInputElement).valueAsNumber;
    this.change({ items: this.spec().items.map((entry, index) => (index === at ? { ...entry, [key]: value } : entry)) });
  }

  protected usePreset(preset: GridPreset): void {
    this.columnsText.set(preset.columns);
    this.rowsText.set(preset.rows);
    this.columnsInvalid.set(false);
    this.rowsInvalid.set(false);
    this.selected.set(0);
    this.change({ mode: 'fixed', columns: parseTracks(preset.columns) ?? [], rows: parseTracks(preset.rows) ?? [], items: preset.items });
  }

  protected pickFormat(id: string): void {
    this.format.set(id as GridFormat);
  }

  protected column(entry: GridItem): string {
    return placementValue(entry.colStart, entry.colSpan) ?? 'auto';
  }

  protected row(entry: GridItem): string {
    return placementValue(entry.rowStart, entry.rowSpan) ?? 'auto';
  }

  protected value(key: PlacementKey): string {
    const value = this.item()[key];
    return value === 0 ? 'auto' : String(value);
  }
}
