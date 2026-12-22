export type CronZone = 'utc' | 'local';

/**
 * `unix` is the 5-field crontab (or 6 with seconds first). `aws` is the 6-field AWS EventBridge / Quartz style
 * `minutes hours day-of-month month day-of-week year`, where one day field must be `?` and weekdays run 1-7 from Sunday.
 */
export type CronFormat = 'unix' | 'aws';

export interface CronSchedule {
  readonly hasSeconds: boolean;
  readonly seconds: ReadonlySet<number>;
  readonly minutes: ReadonlySet<number>;
  readonly hours: ReadonlySet<number>;
  readonly daysOfMonth: ReadonlySet<number>;
  readonly months: ReadonlySet<number>;
  /** Sunday is 0. A 7 in the source is folded into 0. */
  readonly daysOfWeek: ReadonlySet<number>;
  /** True when the field is not a `*` or `?`. When both day fields are restricted, a day matches if either does. */
  readonly domRestricted: boolean;
  readonly dowRestricted: boolean;
  /** The listed years, or null when any year matches. Only the `aws` format has a year field. */
  readonly years: ReadonlySet<number> | null;
}

interface FieldSpec {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  /** Last value a bare `*` expands to. Day of week accepts 7 as Sunday but `*` stops at 6. */
  readonly starEnd: number;
  readonly names?: Readonly<Record<string, number>>;
  /** Maps a parsed value to the 0-6 (Sunday is 0) day number the matcher uses. */
  readonly normalize?: (value: number) => number;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const byShortName = (names: readonly string[], offset: number): Record<string, number> =>
  Object.fromEntries(names.map((name, index) => [name.slice(0, 3).toUpperCase(), index + offset]));

const SECOND: FieldSpec = { label: 'Second', min: 0, max: 59, starEnd: 59 };
const MINUTE: FieldSpec = { label: 'Minute', min: 0, max: 59, starEnd: 59 };
const HOUR: FieldSpec = { label: 'Hour', min: 0, max: 23, starEnd: 23 };
const DAY_OF_MONTH: FieldSpec = { label: 'Day of month', min: 1, max: 31, starEnd: 31 };
const MONTH: FieldSpec = { label: 'Month', min: 1, max: 12, starEnd: 12, names: byShortName(MONTH_NAMES, 1) };
const DAY_OF_WEEK: FieldSpec = {
  label: 'Day of week',
  min: 0,
  max: 7,
  starEnd: 6,
  names: byShortName(DAY_NAMES, 0),
  normalize: value => (value === 7 ? 0 : value),
};

const AWS_DAY_OF_WEEK: FieldSpec = {
  label: 'Day of week',
  min: 1,
  max: 7,
  starEnd: 7,
  names: byShortName(DAY_NAMES, 1),
  normalize: value => value - 1,
};

const YEAR: FieldSpec = { label: 'Year', min: 1970, max: 2199, starEnd: 2199 };

const MACROS: Readonly<Record<string, string>> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const AWS_FIELD_COUNT_MESSAGE =
  'An AWS cron expression has 6 fields: minutes hours day-of-month month day-of-week year.';

const FIELD_COUNT_MESSAGE =
  'A cron expression has 5 fields (minute hour day-of-month month day-of-week), or 6 with seconds first.';

function readValue(token: string, spec: FieldSpec): number {
  const named = spec.names?.[token.toUpperCase()];
  const value = named ?? (/^\d+$/.test(token) ? Number(token) : NaN);
  if (Number.isNaN(value)) {
    throw new Error(`${spec.label}: "${token}" is not a number${spec.names ? ' or name' : ''}.`);
  }
  if (value < spec.min || value > spec.max) {
    throw new Error(`${spec.label}: ${value} is outside ${spec.min}-${spec.max}.`);
  }
  return value;
}

function parseField(text: string, spec: FieldSpec): Set<number> {
  const values = new Set<number>();
  for (const item of text.split(',')) {
    const [rangePart, stepPart, ...extraSteps] = item.split('/');
    if (!rangePart || extraSteps.length) {
      throw new Error(`${spec.label}: "${item}" is not valid.`);
    }
    let step = 1;
    if (stepPart !== undefined) {
      step = /^\d+$/.test(stepPart) ? Number(stepPart) : 0;
      if (step < 1) {
        throw new Error(`${spec.label}: step "${stepPart}" must be a positive number.`);
      }
    }
    let start: number;
    let end: number;
    if (rangePart === '*' || rangePart === '?') {
      start = spec.min;
      end = spec.starEnd;
    } else {
      const [from, to, ...extraBounds] = rangePart.split('-');
      if (extraBounds.length) {
        throw new Error(`${spec.label}: "${item}" is not valid.`);
      }
      start = readValue(from, spec);
      end = to === undefined ? (stepPart === undefined ? start : spec.starEnd) : readValue(to, spec);
    }
    if (start > end) {
      throw new Error(`${spec.label}: range "${rangePart}" starts after it ends.`);
    }
    for (let value = start; value <= end; value += step) {
      values.add(spec.normalize ? spec.normalize(value) : value);
    }
  }
  return values;
}

const isRestricted = (text: string): boolean => !/^[*?]/.test(text);

function parseAwsCron(trimmed: string): CronSchedule {
  const fields = trimmed.split(/\s+/);
  if (fields.length !== 6) {
    throw new Error(AWS_FIELD_COUNT_MESSAGE);
  }
  const [minute, hour, dayOfMonth, month, dayOfWeek, year] = fields;
  const labels = ['Minute', 'Hour', 'Month', 'Year'];
  [minute, hour, month, year].forEach((text, index) => {
    if (text.includes('?')) {
      throw new Error(`${labels[index]}: "?" is only allowed in the day fields.`);
    }
  });
  if (dayOfMonth !== '?' && dayOfWeek !== '?') {
    throw new Error('Day of month and day of week: one of them must be "?".');
  }
  if (dayOfMonth === '?' && dayOfWeek === '?') {
    throw new Error('Day of month and day of week: only one of them can be "?".');
  }
  return {
    hasSeconds: false,
    seconds: new Set([0]),
    minutes: parseField(minute, MINUTE),
    hours: parseField(hour, HOUR),
    daysOfMonth: parseField(dayOfMonth, DAY_OF_MONTH),
    months: parseField(month, MONTH),
    daysOfWeek: parseField(dayOfWeek, AWS_DAY_OF_WEEK),
    domRestricted: isRestricted(dayOfMonth),
    dowRestricted: isRestricted(dayOfWeek),
    years: year === '*' ? null : parseField(year, YEAR),
  };
}

/**
 * Parses a cron expression with 5 fields, or 6 when the first is seconds. With `format` set to `aws` it reads the
 * 6-field EventBridge layout instead. Supports `*`, `?`, lists, ranges,
 * steps, month and weekday names, and the `@daily`-style macros. Throws an Error that names the bad field.
 */
export function parseCron(expression: string, format: CronFormat = 'unix'): CronSchedule {
  const trimmed = expression.trim();
  if (format === 'aws') {
    return parseAwsCron(trimmed);
  }
  if (trimmed.toLowerCase() === '@reboot') {
    throw new Error('@reboot has no schedule.');
  }
  const fields = (MACROS[trimmed.toLowerCase()] ?? trimmed).split(/\s+/);
  if (fields.length !== 5 && fields.length !== 6) {
    throw new Error(FIELD_COUNT_MESSAGE);
  }
  const hasSeconds = fields.length === 6;
  const [second, minute, hour, dayOfMonth, month, dayOfWeek] = hasSeconds ? fields : ['0', ...fields];
  return {
    hasSeconds,
    seconds: parseField(second, SECOND),
    minutes: parseField(minute, MINUTE),
    hours: parseField(hour, HOUR),
    daysOfMonth: parseField(dayOfMonth, DAY_OF_MONTH),
    months: parseField(month, MONTH),
    daysOfWeek: parseField(dayOfWeek, DAY_OF_WEEK),
    domRestricted: isRestricted(dayOfMonth),
    dowRestricted: isRestricted(dayOfWeek),
    years: null,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Next runs
// ---------------------------------------------------------------------------------------------------------

/** How far ahead a search looks. A Feb 29 schedule needs up to 8 years. */
const HORIZON_MS = 10 * 366 * 24 * 3600 * 1000;

function dayMatches(schedule: CronSchedule, date: Date): boolean {
  const dayOfMonth = schedule.daysOfMonth.has(date.getUTCDate());
  const dayOfWeek = schedule.daysOfWeek.has(date.getUTCDay());
  return schedule.domRestricted && schedule.dowRestricted ? dayOfMonth || dayOfWeek : dayOfMonth && dayOfWeek;
}

/**
 * Finds the first wall-clock time at or after `start` that the schedule matches. Times are wall-clock values
 * stored as if they were UTC, so calendar arithmetic is free of time-zone shifts. A field that does not match
 * jumps to the start of its next unit instead of stepping second by second.
 */
function nextWall(schedule: CronSchedule, start: number, limit: number): number | null {
  let wall = start;
  while (wall <= limit) {
    const date = new Date(wall);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const day = date.getUTCDate();
    const hour = date.getUTCHours();
    const minute = date.getUTCMinutes();
    const second = date.getUTCSeconds();
    if (schedule.years && !schedule.years.has(year)) {
      wall = Date.UTC(year + 1, 0, 1);
    } else if (!schedule.months.has(month + 1)) {
      wall = Date.UTC(year, month + 1, 1);
    } else if (!dayMatches(schedule, date)) {
      wall = Date.UTC(year, month, day + 1);
    } else if (!schedule.hours.has(hour)) {
      wall = Date.UTC(year, month, day, hour + 1);
    } else if (!schedule.minutes.has(minute)) {
      wall = Date.UTC(year, month, day, hour, minute + 1);
    } else if (!schedule.seconds.has(second)) {
      wall = Date.UTC(year, month, day, hour, minute, second + 1);
    } else {
      return wall;
    }
  }
  return null;
}

function toWall(date: Date, zone: CronZone): number {
  return zone === 'utc'
    ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds())
    : Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds());
}

function fromWall(wall: number, zone: CronZone): Date {
  if (zone === 'utc') {
    return new Date(wall);
  }
  const date = new Date(wall);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds());
}

/**
 * The next `count` times the schedule fires after `from`, read on the wall clock of `zone`. The list is shorter
 * than `count` when the schedule stops matching within ten years, for example `0 0 31 2 *`.
 */
export function nextRuns(schedule: CronSchedule, from: Date, count: number, zone: CronZone): Date[] {
  const runs: Date[] = [];
  let wall = toWall(from, zone) + 1000;
  const limit = wall + HORIZON_MS;
  while (runs.length < count) {
    const found = nextWall(schedule, wall, limit);
    if (found === null) {
      break;
    }
    runs.push(fromWall(found, zone));
    wall = found + 1000;
  }
  return runs;
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** `2025-01-06 Mon 09:30` in the chosen zone. Seconds are added when the schedule uses them. */
export function formatRun(date: Date, zone: CronZone, withSeconds: boolean): string {
  const utc = zone === 'utc';
  const year = utc ? date.getUTCFullYear() : date.getFullYear();
  const month = utc ? date.getUTCMonth() : date.getMonth();
  const day = utc ? date.getUTCDate() : date.getDate();
  const weekday = utc ? date.getUTCDay() : date.getDay();
  const hour = utc ? date.getUTCHours() : date.getHours();
  const minute = utc ? date.getUTCMinutes() : date.getMinutes();
  const second = utc ? date.getUTCSeconds() : date.getSeconds();
  const clock = `${pad(hour)}:${pad(minute)}${withSeconds ? `:${pad(second)}` : ''}`;
  return `${year}-${pad(month + 1)}-${pad(day)} ${DAY_NAMES[weekday].slice(0, 3)} ${clock}`;
}

// ---------------------------------------------------------------------------------------------------------
// Plain-English description
// ---------------------------------------------------------------------------------------------------------

const sorted = (values: ReadonlySet<number>): number[] => [...values].sort((a, b) => a - b);
const isFull = (values: ReadonlySet<number>, min: number, max: number): boolean => values.size === max - min + 1;
const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** A run of three or more consecutive values reads `a through c`, otherwise the values are listed. */
function listPhrase(values: readonly number[], label: (value: number) => string): string {
  if (values.length >= 3 && values.every((value, index) => index === 0 || value === values[index - 1] + 1)) {
    return `${label(values[0])} through ${label(values[values.length - 1])}`;
  }
  return joinList(values.map(label));
}

/** `a`, `a and b`, `a, b and c`. */
function joinList(labels: readonly string[]): string {
  return labels.length < 2 ? labels.join('') : `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/**
 * The step n of a `*\/n` style set, or null. A step only reads as "every n" when n divides the field's cycle
 * (60 minutes, 24 hours), because `*\/7` restarts every hour and so is not evenly spaced.
 */
function stepOf(values: ReadonlySet<number>, min: number, max: number): number | null {
  const list = sorted(values);
  if (list.length < 2 || list[0] !== min) {
    return null;
  }
  const step = list[1] - list[0];
  const even = list.every((value, index) => index === 0 || value - list[index - 1] === step);
  return even && list[list.length - 1] + step > max && (max + 1) % step === 0 ? step : null;
}

interface Phrase {
  readonly text: string;
  /** True for an explicit time such as "At 09:30", which still needs a day to be added. */
  readonly needsDay: boolean;
}

function describeClock(schedule: CronSchedule): Phrase {
  const minutes = sorted(schedule.minutes);
  const hours = sorted(schedule.hours);
  const allMinutes = isFull(schedule.minutes, 0, 59);
  const minuteStep = stepOf(schedule.minutes, 0, 59);
  const hourStep = stepOf(schedule.hours, 0, 23);

  if (isFull(schedule.hours, 0, 23)) {
    if (allMinutes) {
      return { text: 'Every minute', needsDay: false };
    }
    if (minuteStep) {
      return { text: `Every ${minuteStep} minutes`, needsDay: false };
    }
    if (minutes.length === 1) {
      return { text: minutes[0] === 0 ? 'Every hour, on the hour' : `At minute ${minutes[0]} past every hour`, needsDay: false };
    }
    return { text: `At minutes ${listPhrase(minutes, String)} past every hour`, needsDay: false };
  }

  const hourText = hourStep ? `every ${hourStep} hours` : `${hours.length === 1 ? 'hour' : 'hours'} ${listPhrase(hours, String)}`;
  if (allMinutes) {
    return { text: `Every minute during ${hourText}`, needsDay: false };
  }
  if (minuteStep) {
    return { text: `Every ${minuteStep} minutes during ${hourText}`, needsDay: false };
  }
  if (minutes.length === 1) {
    if (!hourStep && hours.length <= 8) {
      const times = hours.map(hour => `${pad(hour)}:${pad(minutes[0])}`);
      return { text: `At ${joinList(times)}`, needsDay: true };
    }
    return { text: `At minute ${minutes[0]} past ${hourText}`, needsDay: false };
  }
  return { text: `At minutes ${listPhrase(minutes, String)} past ${hourText}`, needsDay: false };
}

/** The seconds part, or null when the schedule fires on second 0 as a 5-field expression does. */
function describeSeconds(schedule: CronSchedule): string | null {
  if (!schedule.hasSeconds || (schedule.seconds.size === 1 && schedule.seconds.has(0))) {
    return null;
  }
  if (isFull(schedule.seconds, 0, 59)) {
    return 'Every second';
  }
  const step = stepOf(schedule.seconds, 0, 59);
  if (step) {
    return `Every ${step} seconds`;
  }
  const seconds = sorted(schedule.seconds);
  return `At ${seconds.length === 1 ? 'second' : 'seconds'} ${listPhrase(seconds, String)}`;
}

function describeDate(schedule: CronSchedule): string {
  const parts: string[] = [];
  const dayOfMonth = isFull(schedule.daysOfMonth, 1, 31)
    ? null
    : `on day ${listPhrase(sorted(schedule.daysOfMonth), String)} of the month`;
  const dayOfWeek = isFull(schedule.daysOfWeek, 0, 6)
    ? null
    : `on ${listPhrase(sorted(schedule.daysOfWeek), day => DAY_NAMES[day])}`;
  if (dayOfMonth && dayOfWeek) {
    parts.push(schedule.domRestricted && schedule.dowRestricted ? `${dayOfMonth} or ${dayOfWeek}` : `${dayOfMonth} and ${dayOfWeek}`);
  } else if (dayOfMonth || dayOfWeek) {
    parts.push(dayOfMonth ?? dayOfWeek ?? '');
  }
  if (!isFull(schedule.months, 1, 12)) {
    parts.push(`in ${listPhrase(sorted(schedule.months), month => MONTH_NAMES[month - 1])}`);
  }
  return parts.join(', ');
}

function describeYear(schedule: CronSchedule): string {
  return schedule.years ? `in ${listPhrase(sorted(schedule.years), String)}` : '';
}

/** One English sentence for the schedule, for example `At 09:30, on Monday through Friday`. */
export function describeCron(schedule: CronSchedule): string {
  const seconds = describeSeconds(schedule);
  const clock = describeClock(schedule);
  const everyMinute = isFull(schedule.minutes, 0, 59) && isFull(schedule.hours, 0, 23);
  const time = seconds && everyMinute ? seconds : seconds ? `${seconds}, ${lowerFirst(clock.text)}` : clock.text;
  const date = describeDate(schedule);
  const year = describeYear(schedule);
  const base = date ? `${time}, ${date}` : clock.needsDay ? `${time}, every day` : time;
  return year ? `${base}, ${year}` : base;
}
