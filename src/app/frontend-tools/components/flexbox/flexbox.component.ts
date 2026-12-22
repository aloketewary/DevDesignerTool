import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { TuiSlider } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  DEFAULT_FLEX, DEFAULT_FLEX_ITEM, FlexFormat, FlexItem, FlexSelf, FlexSpec, formatFlex, MAX_FLEX_ITEMS,
} from '../../utils/flexbox';
import { ChoiceGroupComponent, ChoiceOption } from '../choice-group/choice-group.component';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';

type ContainerKey = 'direction' | 'wrap' | 'justify' | 'align' | 'alignContent';

const DIRECTIONS: readonly ChoiceOption[] = [
  { id: 'row', label: 'Row' }, { id: 'row-reverse', label: 'Row reverse' }, { id: 'column', label: 'Column' }, { id: 'column-reverse', label: 'Column reverse' },
];
const WRAPS: readonly ChoiceOption[] = [
  { id: 'nowrap', label: 'No wrap' }, { id: 'wrap', label: 'Wrap' }, { id: 'wrap-reverse', label: 'Wrap reverse' },
];
const JUSTIFY: readonly ChoiceOption[] = [
  { id: 'flex-start', label: 'Start' }, { id: 'center', label: 'Center' }, { id: 'flex-end', label: 'End' },
  { id: 'space-between', label: 'Between' }, { id: 'space-around', label: 'Around' }, { id: 'space-evenly', label: 'Evenly' },
];
const ALIGN: readonly ChoiceOption[] = [
  { id: 'stretch', label: 'Stretch' }, { id: 'flex-start', label: 'Start' }, { id: 'center', label: 'Center' },
  { id: 'flex-end', label: 'End' }, { id: 'baseline', label: 'Baseline' },
];
const CONTENT: readonly ChoiceOption[] = [{ id: 'stretch', label: 'Stretch' }, ...JUSTIFY];
const SELF: readonly ChoiceOption[] = [{ id: 'auto', label: 'Auto' }, ...ALIGN];
const BASIS: readonly ChoiceOption[] = [{ id: 'auto', label: 'Auto' }, { id: 'fixed', label: 'Fixed' }];
const FORMATS: readonly OutputFormat[] = [{ id: 'css', label: 'CSS' }, { id: 'tailwind', label: 'Tailwind' }];
const FIXED_BASIS = 120;

/** Sets up a flex container and its items, shows how they lay out, and writes the CSS or Tailwind classes. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-flexbox',
  host: { class: 'page' },
  templateUrl: './flexbox.component.html',
  styleUrls: ['./flexbox.component.scss'],
  imports: [PageHeaderComponent, TuiSlider, ChoiceGroupComponent, CodeOutputComponent],
})
export class FlexboxComponent {
  protected readonly directions = DIRECTIONS;
  protected readonly wraps = WRAPS;
  protected readonly justifies = JUSTIFY;
  protected readonly aligns = ALIGN;
  protected readonly contents = CONTENT;
  protected readonly selves = SELF;
  protected readonly basisModes = BASIS;
  protected readonly formats = FORMATS;
  protected readonly maxItems = MAX_FLEX_ITEMS;

  protected readonly spec = signal<FlexSpec>(DEFAULT_FLEX);
  protected readonly selected = signal(0);
  protected readonly format = signal<FlexFormat>('css');

  protected readonly output = computed(() => formatFlex(this.spec(), this.format()));
  protected readonly item = computed<FlexItem>(() => this.spec().items[this.selected()] ?? DEFAULT_FLEX_ITEM);
  protected readonly itemChoices = computed<readonly ChoiceOption[]>(() =>
    this.spec().items.map((_, index) => ({ id: String(index), label: String(index + 1) }))
  );
  protected readonly canWrap = computed(() => this.spec().wrap !== 'nowrap');

  protected setContainer(key: ContainerKey, id: string): void {
    this.spec.update(current => ({ ...current, [key]: id }));
  }

  protected setGap(event: Event): void {
    this.spec.update(current => ({ ...current, gap: (event.target as HTMLInputElement).valueAsNumber }));
  }

  protected setCount(event: Event): void {
    const count = (event.target as HTMLInputElement).valueAsNumber;
    this.spec.update(current => ({
      ...current,
      items: Array.from({ length: count }, (_, index) => current.items[index] ?? DEFAULT_FLEX_ITEM),
    }));
    this.selected.update(index => Math.min(index, count - 1));
  }

  protected select(id: string): void {
    this.selected.set(Number(id));
  }

  protected setNumber(key: 'grow' | 'shrink' | 'order' | 'basis', event: Event): void {
    this.patch({ [key]: (event.target as HTMLInputElement).valueAsNumber });
  }

  protected setBasisMode(id: string): void {
    this.patch({ basis: id === 'auto' ? null : (this.item().basis ?? FIXED_BASIS) });
  }

  protected setSelf(id: string): void {
    this.patch({ alignSelf: id as FlexSelf });
  }

  protected pickFormat(id: string): void {
    this.format.set(id as FlexFormat);
  }

  protected resetItem(): void {
    this.patch(DEFAULT_FLEX_ITEM);
  }

  protected padding(index: number): number {
    return 0.5 + (index % 3) * 0.5;
  }

  private patch(change: Partial<FlexItem>): void {
    const at = this.selected();
    this.spec.update(current => ({
      ...current,
      items: current.items.map((item, index) => (index === at ? { ...item, ...change } : item)),
    }));
  }
}
