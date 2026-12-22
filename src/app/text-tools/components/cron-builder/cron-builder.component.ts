import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, model, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiTextfield } from '@taiga-ui/core';
import { TuiSelect } from '@taiga-ui/kit';
import { Observable } from 'rxjs';
import { CronFormat } from '../../utils/cron';
import {
  buildCron,
  convertCronState,
  CronBuilderState,
  CronFieldDef,
  CronFieldKey,
  CronFieldMode,
  CronFieldState,
  cronFieldDefs,
  defaultCronState,
  readCron,
} from '../../utils/cron-builder';

const MODE_KEYS: Readonly<Record<CronFieldMode, string>> = {
  every: 'TEXT.CRON.MODE.EVERY',
  step: 'TEXT.CRON.MODE.STEP',
  range: 'TEXT.CRON.MODE.RANGE',
  list: 'TEXT.CRON.MODE.LIST',
};
const FORMAT_KEYS: Readonly<Record<CronFormat, string>> = { unix: 'TEXT.CRON.FORMAT.UNIX', aws: 'TEXT.CRON.FORMAT.AWS' };
const FORMATS: readonly CronFormat[] = ['unix', 'aws'];

interface FieldView {
  readonly def: CronFieldDef;
  readonly field: CronFieldState;
  readonly modeItems: readonly string[];
  readonly modeLabel: string;
  readonly stepItems: readonly string[];
  readonly valueItems: readonly string[];
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly values: readonly { readonly value: number; readonly label: string; readonly on: boolean }[];
}

/** Dropdowns that build a cron expression in `expression`, and read it back when the text is typed or pasted. */
@Component({
  selector: 'app-cron-builder',
  templateUrl: './cron-builder.component.html',
  styleUrl: './cron-builder.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, TuiButton, TuiSelect, TuiTextfield],
})
export class CronBuilderComponent {
  readonly expression = model.required<string>();
  readonly format = model.required<CronFormat>();
  private readonly translate = inject(TranslateService);
  private readonly year = new Date().getFullYear();
  private readonly texts = toSignal(
    this.translate.stream([...Object.values(MODE_KEYS), ...Object.values(FORMAT_KEYS)]) as Observable<Record<string, string>>,
    { initialValue: {} as Record<string, string> }
  );
  protected readonly formatItems = computed(() => FORMATS.map(format => this.text(FORMAT_KEYS[format])));
  protected readonly formatLabel = computed(() => this.text(FORMAT_KEYS[this.format()]));
  /** The fields as read from the expression. Text the builder cannot show leaves the last readable fields in place. */
  private readonly state = linkedSignal<{ text: string; format: CronFormat }, { state: CronBuilderState; format: CronFormat }>({
    source: () => ({ text: this.expression(), format: this.format() }),
    computation: ({ text, format }, previous) => ({
      state: readCron(format, text, this.year) ?? (previous?.value.format === format ? previous.value.state : defaultCronState(format, this.year)),
      format,
    }),
  });
  /** Set when an edit reset the other AWS day field to `?`. */
  private readonly dayReset = signal(false);
  protected readonly dayNote = computed(() => this.dayReset() || buildCron(this.format(), this.state().state, this.year).dayConflict);
  protected readonly views = computed<readonly FieldView[]>(() => {
    const state = this.state().state;
    return cronFieldDefs(this.format(), this.year).map(def => {
      const field = state[def.key];
      const valueItems = this.range(def).map(value => def.label(value));
      return {
        def,
        field,
        modeItems: def.modes.map(mode => this.text(MODE_KEYS[mode])),
        modeLabel: this.text(MODE_KEYS[field.mode]),
        stepItems: (def.steps.includes(field.step) ? def.steps : [...def.steps, field.step].sort((a, b) => a - b)).map(String),
        valueItems,
        fromLabel: def.label(field.from),
        toLabel: def.label(field.to),
        values: this.range(def).map(value => ({ value, label: def.label(value), on: field.values.includes(value) })),
      };
    });
  });

  protected pickFormat(label: string): void {
    const next = FORMATS.find(format => this.text(FORMAT_KEYS[format]) === label);
    if (!next || next === this.format()) {
      return;
    }
    const state = convertCronState(this.state().state, next, this.year);
    this.dayReset.set(false);
    this.expression.set(buildCron(next, state, this.year).expression);
    this.format.set(next);
  }

  protected pickMode(view: FieldView, label: string): void {
    const mode = view.def.modes.find(candidate => this.text(MODE_KEYS[candidate]) === label);
    if (mode) {
      this.patch(view.def.key, { mode });
    }
  }

  protected pickStep(view: FieldView, label: string): void {
    this.patch(view.def.key, { step: Number(label) });
  }

  protected pickFrom(view: FieldView, label: string): void {
    const from = this.valueOf(view, label);
    if (from !== null) {
      this.patch(view.def.key, view.field.mode === 'range' && from > view.field.to ? { from, to: from } : { from });
    }
  }

  protected pickTo(view: FieldView, label: string): void {
    const to = this.valueOf(view, label);
    if (to !== null) {
      this.patch(view.def.key, view.field.mode === 'range' && to < view.field.from ? { from: to, to } : { to });
    }
  }

  /** Adds or removes one value. The last value stays, because an empty list is not an expression. */
  protected toggle(view: FieldView, value: number): void {
    const current = this.state().state[view.def.key].values;
    const values = current.includes(value) ? current.filter(candidate => candidate !== value) : [...current, value];
    if (values.length) {
      this.patch(view.def.key, { values });
    }
  }

  private patch(key: CronFieldKey, change: Partial<CronFieldState>): void {
    const state = this.state().state;
    const next: CronBuilderState = { ...state, [key]: { ...state[key], ...change } };
    const other = key === 'dayOfMonth' ? 'dayOfWeek' : key === 'dayOfWeek' ? 'dayOfMonth' : null;
    const reset = this.format() === 'aws' && other !== null && next[key].mode !== 'every' && next[other].mode !== 'every';
    this.dayReset.set(reset);
    this.expression.set(buildCron(this.format(), reset ? { ...next, [other]: defaultCronState('aws', this.year)[other] } : next, this.year).expression);
  }

  private range(def: CronFieldDef): number[] {
    return Array.from({ length: def.max - def.min + 1 }, (_, index) => def.min + index);
  }

  private valueOf(view: FieldView, label: string): number | null {
    const index = view.valueItems.indexOf(label);
    return index < 0 ? null : view.def.min + index;
  }

  private text(key: string): string {
    return this.texts()[key] ?? key;
  }
}
