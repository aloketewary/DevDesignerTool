import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  contextError, convertAll, CSS_UNITS, CssConversion, CssUnit, formatNumber, pxToRelative, REFERENCE_PX, RelativeUnit, UnitContext,
} from '../../utils/css-units';
import { ChoiceGroupComponent, ChoiceOption } from '../choice-group/choice-group.component';
import { CodeOutputComponent } from '../code-output/code-output.component';
import { CopyTileComponent } from '../copy-tile/copy-tile.component';

const UNIT_CHOICES: readonly ChoiceOption[] = CSS_UNITS.map(unit => ({ id: unit, label: unit }));
const TARGETS: readonly ChoiceOption[] = [{ id: 'rem', label: 'rem' }, { id: 'em', label: 'em' }];
const SAMPLE_CSS = '.card {\n  padding: 24px 16px;\n  margin-bottom: 32px;\n  border: 1px solid #ccc;\n  font-size: 14px;\n}';

/** Converts between px, rem, em, pt and percent for a root size and a parent size, and rewrites px in CSS. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-units',
  host: { class: 'page' },
  templateUrl: './units.component.html',
  styleUrls: ['./units.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiTextfield, ChoiceGroupComponent, CodeOutputComponent, CopyTileComponent],
})
export class UnitsComponent {
  protected readonly unitChoices = UNIT_CHOICES;
  protected readonly targets = TARGETS;
  protected readonly units = CSS_UNITS;

  protected readonly value = signal(24);
  protected readonly from = signal<CssUnit>('px');
  protected readonly root = signal(16);
  protected readonly parent = signal(16);
  protected readonly css = signal(SAMPLE_CSS);
  protected readonly target = signal<RelativeUnit>('rem');
  protected readonly keepOnePixel = signal(true);

  protected readonly context = computed<UnitContext>(() => ({ root: this.root(), parent: this.parent() }));
  protected readonly error = computed(() => contextError(this.context()));
  protected readonly results = computed(() => (this.error() ? null : convertAll(this.value(), this.from(), this.context())));
  protected readonly conversion = computed<CssConversion>(() =>
    this.error() ? { css: '', count: 0 } : pxToRelative(this.css(), this.target(), this.context(), this.keepOnePixel())
  );
  protected readonly reference = computed(() =>
    this.error() ? [] : REFERENCE_PX.map(px => ({ px, ...convertAll(px, 'px', this.context()) }))
  );

  protected format(unit: CssUnit): string {
    const results = this.results();
    return results ? `${formatNumber(results[unit])}${unit}` : '';
  }

  protected formatValue(value: number, unit: CssUnit): string {
    return `${formatNumber(value)}${unit}`;
  }

  protected setNumber(target: 'value' | 'root' | 'parent', value: unknown): void {
    this[target].set(Number(value));
  }

  protected setFrom(id: string): void {
    this.from.set(id as CssUnit);
  }

  protected setTarget(id: string): void {
    this.target.set(id as RelativeUnit);
  }
}
