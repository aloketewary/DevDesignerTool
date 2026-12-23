import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiInput, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  closestCommon, COMMON_RATIOS, formatRatio, heightFor, paddingTopPercent, parseRatio, Ratio, RatioFormat, reduceRatio, TABLE_WIDTHS, widthFor,
} from '../../utils/aspect-ratio';
import { round } from '../../utils/css-format';
import { ChoiceGroupComponent, ChoiceOption } from '../choice-group/choice-group.component';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';
import { CopyTileComponent } from '../copy-tile/copy-tile.component';

const FORMATS: readonly OutputFormat[] = [{ id: 'css', label: 'CSS' }, { id: 'tailwind', label: 'Tailwind' }];
const RATIO_CHOICES: readonly ChoiceOption[] = COMMON_RATIOS.map(ratio => ({ id: ratio.label, label: ratio.label }));

/** Reduces a size to its ratio, names the nearest common ratio, scales a size along it and writes the CSS. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-aspect-ratio',
  host: { class: 'page' },
  templateUrl: './aspect-ratio.component.html',
  styleUrls: ['./aspect-ratio.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiInput, TuiTextfield, ChoiceGroupComponent, CodeOutputComponent, CopyTileComponent],
})
export class AspectRatioComponent {
  protected readonly formats = FORMATS;
  protected readonly ratioChoices = RATIO_CHOICES;
  protected readonly widths = TABLE_WIDTHS;

  protected readonly width = signal(1920);
  protected readonly height = signal(1080);
  protected readonly scaleWidth = signal(1280);
  protected readonly scaleHeight = signal(720);
  protected readonly ratioText = signal('');
  protected readonly ratioInvalid = signal(false);
  protected readonly format = signal<RatioFormat>('css');

  protected readonly ratio = computed<Ratio | null>(() => reduceRatio(this.width(), this.height()));
  protected readonly common = computed(() => closestCommon(this.width(), this.height()));
  /** The chip to show as chosen: only when the size is exactly a common ratio. */
  protected readonly chosen = computed(() => {
    const match = this.common();
    return match && match.difference === 0 ? match.ratio.label : '';
  });
  protected readonly output = computed(() => {
    const ratio = this.ratio();
    return ratio ? formatRatio(ratio, this.format()) : '';
  });
  protected readonly padding = computed(() => {
    const ratio = this.ratio();
    return ratio ? paddingTopPercent(ratio) : null;
  });
  protected readonly scaledHeight = computed(() => {
    const ratio = this.ratio();
    return ratio ? round(heightFor(this.scaleWidth(), ratio)) : null;
  });
  protected readonly scaledWidth = computed(() => {
    const ratio = this.ratio();
    return ratio ? round(widthFor(this.scaleHeight(), ratio)) : null;
  });
  protected readonly table = computed(() => {
    const ratio = this.ratio();
    return ratio ? TABLE_WIDTHS.map(width => ({ width, height: round(heightFor(width, ratio)) })) : [];
  });

  protected set(target: 'width' | 'height' | 'scaleWidth' | 'scaleHeight', value: unknown): void {
    this[target].set(Number(value));
  }

  /** A common ratio keeps the width and sets the height to match. */
  protected useRatio(label: string): void {
    const ratio = COMMON_RATIOS.find(item => item.label === label);
    if (ratio && this.width() > 0) {
      this.height.set(round(heightFor(this.width(), ratio)));
    }
  }

  /** A typed ratio such as 5:2 does the same. */
  protected typeRatio(text: string): void {
    this.ratioText.set(text);
    const ratio = parseRatio(text);
    this.ratioInvalid.set(text.trim() !== '' && ratio === null);
    if (ratio && this.width() > 0) {
      this.height.set(round(heightFor(this.width(), ratio)));
    }
  }

  protected pickFormat(id: string): void {
    this.format.set(id as RatioFormat);
  }

  protected number(value: number): string {
    return String(round(value, 4));
  }
}
