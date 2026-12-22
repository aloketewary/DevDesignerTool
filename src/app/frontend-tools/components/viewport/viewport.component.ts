import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiInput, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { formatNumber } from '../../utils/css-units';
import {
  cssViewport, densityBucket, isPositive, PAPER_SIZES, pixelsPerInch, printSize, VIEWPORT_UNITS, viewportConvert, ViewportUnit,
} from '../../utils/screen';
import { ChoiceGroupComponent, ChoiceOption } from '../choice-group/choice-group.component';
import { CopyTileComponent } from '../copy-tile/copy-tile.component';

type Field =
  | 'viewWidth' | 'viewHeight' | 'amount'
  | 'deviceWidth' | 'deviceHeight' | 'diagonal' | 'ratio'
  | 'paperWidth' | 'paperHeight' | 'dpi';

const UNIT_CHOICES: readonly ChoiceOption[] = VIEWPORT_UNITS.map(unit => ({ id: unit, label: unit }));
const PAPER_CHOICES: readonly ChoiceOption[] = PAPER_SIZES.map(paper => ({ id: paper.id, label: paper.label }));
const NO_VIEWPORT = 'Width and height must be numbers above 0.';

interface FieldSpec {
  readonly key: Field;
  readonly label: string;
  readonly step: string;
}

/** Three small calculators: viewport units, screen density and print size. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-viewport',
  host: { class: 'page' },
  templateUrl: './viewport.component.html',
  styleUrls: ['./viewport.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiInput, TuiTextfield, ChoiceGroupComponent, CopyTileComponent],
})
export class ViewportComponent {
  protected readonly unitChoices = UNIT_CHOICES;
  protected readonly paperChoices = PAPER_CHOICES;
  protected readonly units = VIEWPORT_UNITS;
  protected readonly noViewport = NO_VIEWPORT;

  protected readonly viewFields: readonly FieldSpec[] = [
    { key: 'viewWidth', label: 'Viewport width (px)', step: '1' },
    { key: 'viewHeight', label: 'Viewport height (px)', step: '1' },
    { key: 'amount', label: 'Value', step: 'any' },
  ];
  protected readonly deviceFields: readonly FieldSpec[] = [
    { key: 'deviceWidth', label: 'Screen width (device px)', step: '1' },
    { key: 'deviceHeight', label: 'Screen height (device px)', step: '1' },
    { key: 'diagonal', label: 'Diagonal (inches)', step: '0.1' },
    { key: 'ratio', label: 'Device pixel ratio', step: '0.25' },
  ];
  protected readonly printFields: readonly FieldSpec[] = [
    { key: 'paperWidth', label: 'Width (mm)', step: '1' },
    { key: 'paperHeight', label: 'Height (mm)', step: '1' },
    { key: 'dpi', label: 'Resolution (DPI)', step: '10' },
  ];

  private readonly values = signal<Readonly<Record<Field, number>>>({
    viewWidth: 1440, viewHeight: 900, amount: 100,
    deviceWidth: 2532, deviceHeight: 1170, diagonal: 6.1, ratio: 3,
    paperWidth: 210, paperHeight: 297, dpi: 300,
  });
  protected readonly from = signal<ViewportUnit>('px');

  protected readonly viewport = computed(() => {
    const { viewWidth, viewHeight, amount } = this.values();
    return isPositive(viewWidth, viewHeight) ? viewportConvert(amount, this.from(), { width: viewWidth, height: viewHeight }) : null;
  });
  protected readonly screen = computed(() => {
    const { deviceWidth, deviceHeight, diagonal, ratio } = this.values();
    return {
      ppi: pixelsPerInch(deviceWidth, deviceHeight, diagonal),
      css: cssViewport(deviceWidth, deviceHeight, ratio),
      density: densityBucket(ratio),
    };
  });
  protected readonly print = computed(() => {
    const { paperWidth, paperHeight, dpi } = this.values();
    return printSize(paperWidth, paperHeight, dpi);
  });
  protected readonly paperId = computed(() => {
    const { paperWidth, paperHeight } = this.values();
    return PAPER_SIZES.find(paper => paper.widthMm === paperWidth && paper.heightMm === paperHeight)?.id ?? '';
  });

  protected value(key: Field): number {
    return this.values()[key];
  }

  protected set(key: Field, value: unknown): void {
    this.values.update(current => ({ ...current, [key]: Number(value) }));
  }

  protected setFrom(id: string): void {
    this.from.set(id as ViewportUnit);
  }

  protected setPaper(id: string): void {
    const paper = PAPER_SIZES.find(item => item.id === id);
    if (paper) {
      this.values.update(current => ({ ...current, paperWidth: paper.widthMm, paperHeight: paper.heightMm }));
    }
  }

  protected viewportValue(unit: ViewportUnit): string {
    const result = this.viewport();
    return result ? `${formatNumber(result[unit])}${unit}` : '';
  }

  protected number(value: number): string {
    return formatNumber(value, 2);
  }
}
