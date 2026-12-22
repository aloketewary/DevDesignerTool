import { CronFormat } from './cron';

export type CronFieldKey = 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek' | 'year';
export type CronFieldMode = 'every' | 'step' | 'range' | 'list';

/** What the builder shows for one field. Only the parts the field's `mode` uses matter. */
export interface CronFieldState {
  readonly mode: CronFieldMode;
  /** `every N`, from `from`. */
  readonly step: number;
  /** The first value of a range, or where a step starts. */
  readonly from: number;
  readonly to: number;
  /** The picked values of a `list` field. */
  readonly values: readonly number[];
}

export type CronBuilderState = Record<CronFieldKey, CronFieldState>;

export interface CronFieldDef {
  readonly key: CronFieldKey;
  /** Suffix of the `TEXT.CRON.FIELD.*` translation key. */
  readonly labelKey: string;
  readonly min: number;
  readonly max: number;
  readonly modes: readonly CronFieldMode[];
  /** The steps offered in the step dropdown. */
  readonly steps: readonly number[];
  /** Text for a value in the dropdowns and the value grid. */
  readonly label: (value: number) => string;
  /** Names a value can be written as in an expression, in `min` order. */
  readonly names?: readonly string[];
}

export interface CronBuild {
  readonly expression: string;
  /** AWS only: both day fields were restricted, and only the day of week was kept. */
  readonly dayConflict: boolean;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** How many years the year dropdowns list, starting with the current one. */
const YEAR_SPAN = 30;

const pad = (value: number): string => String(value).padStart(2, '0');

const ALL_MODES: readonly CronFieldMode[] = ['every', 'step', 'range', 'list'];

/** The fields of a format in expression order. `year` is the current year, where the year dropdown starts. */
export function cronFieldDefs(format: CronFormat, year: number): readonly CronFieldDef[] {
  const aws = format === 'aws';
  const defs: CronFieldDef[] = [
    { key: 'minute', labelKey: 'MINUTE', min: 0, max: 59, modes: ALL_MODES, steps: [2, 3, 4, 5, 6, 10, 12, 15, 20, 30], label: pad },
    { key: 'hour', labelKey: 'HOUR', min: 0, max: 23, modes: ALL_MODES, steps: [2, 3, 4, 6, 8, 12], label: pad },
    { key: 'dayOfMonth', labelKey: 'DAY_OF_MONTH', min: 1, max: 31, modes: ALL_MODES, steps: [2, 3, 5, 7, 10, 15], label: String },
    { key: 'month', labelKey: 'MONTH', min: 1, max: 12, modes: ALL_MODES, steps: [2, 3, 4, 6], label: value => MONTHS[value - 1], names: MONTHS },
    {
      key: 'dayOfWeek',
      labelKey: 'DAY_OF_WEEK',
      min: aws ? 1 : 0,
      max: aws ? 7 : 6,
      modes: ['every', 'range', 'list'],
      steps: [],
      label: value => WEEKDAYS[value - (aws ? 1 : 0)],
      names: WEEKDAYS,
    },
  ];
  if (aws) {
    defs.push({ key: 'year', labelKey: 'YEAR', min: year, max: year + YEAR_SPAN, modes: ALL_MODES, steps: [2, 3, 4, 5, 10], label: String });
  }
  return defs;
}

function defaultField(def: CronFieldDef): CronFieldState {
  return { mode: 'every', step: def.steps[0] ?? 1, from: def.min, to: def.max, values: [def.min] };
}

export function defaultCronState(format: CronFormat, year: number): CronBuilderState {
  const defs = [...cronFieldDefs(format, year)];
  if (format !== 'aws') {
    defs.push(cronFieldDefs('aws', year).find(def => def.key === 'year')!);
  }
  return Object.fromEntries(defs.map(def => [def.key, defaultField(def)])) as CronBuilderState;
}

/** The expression text of one field. */
export function buildCronField(def: CronFieldDef, field: CronFieldState): string {
  switch (field.mode) {
    case 'step':
      return field.from === def.min ? `*/${field.step}` : `${field.from}/${field.step}`;
    case 'range':
      return `${Math.min(field.from, field.to)}-${Math.max(field.from, field.to)}`;
    case 'list':
      return field.values.length ? [...field.values].sort((a, b) => a - b).join(',') : '*';
    default:
      return '*';
  }
}

/**
 * Joins the fields into an expression. AWS needs a `?` in one day field, so the day field left on "every" turns into
 * `?` as soon as the other one is restricted. When both are restricted AWS has no way to say it, so day of week wins.
 */
export function buildCron(format: CronFormat, state: CronBuilderState, year: number): CronBuild {
  const defs = cronFieldDefs(format, year);
  const text = Object.fromEntries(defs.map(def => [def.key, buildCronField(def, state[def.key])])) as Record<CronFieldKey, string>;
  let dayConflict = false;
  if (format === 'aws') {
    const domAny = state.dayOfMonth.mode === 'every';
    const dowAny = state.dayOfWeek.mode === 'every';
    if (domAny && dowAny) {
      text.dayOfWeek = '?';
    } else if (domAny) {
      text.dayOfMonth = '?';
    } else if (dowAny) {
      text.dayOfWeek = '?';
    } else {
      text.dayOfMonth = '?';
      dayConflict = true;
    }
  }
  return { expression: defs.map(def => text[def.key]).join(' '), dayConflict };
}

function readValue(def: CronFieldDef, token: string, unix: boolean): number | null {
  const named = def.names?.findIndex(name => name.toUpperCase() === token.toUpperCase()) ?? -1;
  let value: number;
  if (named >= 0) {
    value = named + def.min;
  } else if (/^\d+$/.test(token)) {
    value = Number(token);
  } else {
    return null;
  }
  if (unix && def.key === 'dayOfWeek' && value === 7) {
    value = 0;
  }
  return value >= def.min && value <= def.max ? value : null;
}

function readField(def: CronFieldDef, text: string, unix: boolean): CronFieldState | null {
  const base = defaultField(def);
  if (text === '*' || text === '?') {
    return base;
  }
  const step = /^([^/,-]+)\/(\d+)$/.exec(text);
  if (step) {
    const from = step[1] === '*' ? def.min : readValue(def, step[1], unix);
    const size = Number(step[2]);
    return from === null || size < 1 || size > def.max - def.min || !def.modes.includes('step') ? null : { ...base, mode: 'step', step: size, from };
  }
  const range = /^([^/,-]+)-([^/,-]+)$/.exec(text);
  if (range) {
    const from = readValue(def, range[1], unix);
    const to = readValue(def, range[2], unix);
    return from === null || to === null || from > to ? null : { ...base, mode: 'range', from, to };
  }
  const values = text.split(',').map(token => readValue(def, token, unix));
  if (values.some(value => value === null)) {
    return null;
  }
  return { ...base, mode: 'list', values: [...new Set(values as number[])].sort((a, b) => a - b) };
}

/**
 * Reads an expression back into builder fields, or null when it uses something the builder cannot show: another
 * field count, step ranges such as `1-30/5`, `L`, `W`, `#`, or a value outside a dropdown.
 */
export function readCron(format: CronFormat, text: string, year: number): CronBuilderState | null {
  const defs = cronFieldDefs(format, year);
  const parts = text.trim().split(/\s+/);
  if (parts.length !== defs.length) {
    return null;
  }
  const state = defaultCronState(format, year);
  for (let index = 0; index < defs.length; index++) {
    const field = readField(defs[index], parts[index], format === 'unix');
    if (!field) {
      return null;
    }
    state[defs[index].key] = field;
  }
  return state;
}

/** Carries the fields over when the format changes. Weekdays count from 0 in `unix` and from 1 in `aws`. */
export function convertCronState(state: CronBuilderState, to: CronFormat, year: number): CronBuilderState {
  const next = { ...defaultCronState(to, year), ...state };
  const shift = to === 'aws' ? 1 : -1;
  const day = state.dayOfWeek;
  next.dayOfWeek = { ...day, from: day.from + shift, to: day.to + shift, values: day.values.map(value => value + shift) };
  if (to === 'aws') {
    next.year = defaultCronState('aws', year).year;
  }
  return next;
}
