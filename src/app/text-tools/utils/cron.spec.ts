import { describeCron, formatRun, nextRuns, parseCron } from './cron';

const describe_ = (expression: string): string => describeCron(parseCron(expression));
const runs = (expression: string, from: string, count = 4): string[] =>
  nextRuns(parseCron(expression), new Date(from), count, 'utc').map(date => formatRun(date, 'utc', true));

describe('parseCron', () => {
  it('reads 5 fields with the seconds fixed at 0, and 6 fields with seconds first', () => {
    const five = parseCron('*/15 9 * * *');
    expect(five.hasSeconds).toBeFalse();
    expect([...five.seconds]).toEqual([0]);
    expect([...five.minutes]).toEqual([0, 15, 30, 45]);
    const six = parseCron('30 */20 * * * *');
    expect(six.hasSeconds).toBeTrue();
    expect([...six.seconds]).toEqual([30]);
    expect([...six.minutes]).toEqual([0, 20, 40]);
  });

  it('expands lists, ranges, steps and names', () => {
    const schedule = parseCron('0 8-10,20 1,15 JAN-MAR MON-FRI');
    expect([...schedule.hours]).toEqual([8, 9, 10, 20]);
    expect([...schedule.daysOfMonth]).toEqual([1, 15]);
    expect([...schedule.months]).toEqual([1, 2, 3]);
    expect([...schedule.daysOfWeek]).toEqual([1, 2, 3, 4, 5]);
    expect([...parseCron('10/20 * * * *').minutes]).toEqual([10, 30, 50]);
  });

  it('treats 7 as Sunday and ? as any', () => {
    expect([...parseCron('0 0 ? * 5-7').daysOfWeek]).toEqual([5, 6, 0]);
    expect(parseCron('0 0 ? * *').domRestricted).toBeFalse();
  });

  it('expands macros', () => {
    expect([...parseCron('@hourly').minutes]).toEqual([0]);
    expect(parseCron('@yearly').months.size).toBe(1);
    expect(() => parseCron('@reboot')).toThrowError(/no schedule/);
  });

  it('names the field that is wrong', () => {
    expect(() => parseCron('61 * * * *')).toThrowError('Minute: 61 is outside 0-59.');
    expect(() => parseCron('* 24 * * *')).toThrowError('Hour: 24 is outside 0-23.');
    expect(() => parseCron('* * 0 * *')).toThrowError('Day of month: 0 is outside 1-31.');
    expect(() => parseCron('* * * foo *')).toThrowError('Month: "foo" is not a number or name.');
    expect(() => parseCron('*/0 * * * *')).toThrowError(/step/);
    expect(() => parseCron('30-10 * * * *')).toThrowError(/starts after it ends/);
    expect(() => parseCron('1,,2 * * * *')).toThrowError(/not valid/);
    expect(() => parseCron('* * *')).toThrowError(/5 fields/);
    expect(() => parseCron('* * * * * * *')).toThrowError(/5 fields/);
  });
});

describe('describeCron', () => {
  it('describes recurring minutes and hours', () => {
    expect(describe_('* * * * *')).toBe('Every minute');
    expect(describe_('*/5 * * * *')).toBe('Every 5 minutes');
    expect(describe_('0 * * * *')).toBe('Every hour, on the hour');
    expect(describe_('15 * * * *')).toBe('At minute 15 past every hour');
    expect(describe_('15,45 * * * *')).toBe('At minutes 15 and 45 past every hour');
    expect(describe_('0 */6 * * *')).toBe('At minute 0 past every 6 hours');
    expect(describe_('* 9-17 * * *')).toBe('Every minute during hours 9 through 17');
    expect(describe_('0 9-17 * * *')).toBe('At minute 0 past hours 9 through 17');
  });

  it('does not call an uneven step "every n"', () => {
    expect(describe_('*/7 * * * *')).toBe('At minutes 0, 7, 14, 21, 28, 35, 42, 49 and 56 past every hour');
  });

  it('describes explicit times and days', () => {
    expect(describe_('30 9 * * *')).toBe('At 09:30, every day');
    expect(describe_('0 9,17 * * *')).toBe('At 09:00 and 17:00, every day');
    expect(describe_('30 9 * * 1-5')).toBe('At 09:30, on Monday through Friday');
    expect(describe_('0 0 * * 0,6')).toBe('At 00:00, on Sunday and Saturday');
    expect(describe_('0 0 1 * *')).toBe('At 00:00, on day 1 of the month');
    expect(describe_('0 0 1 1 *')).toBe('At 00:00, on day 1 of the month, in January');
    expect(describe_('@daily')).toBe('At 00:00, every day');
  });

  it('says either day field can match when both are set', () => {
    expect(describe_('0 0 13 * 5')).toBe('At 00:00, on day 13 of the month or on Friday');
  });

  it('describes the seconds field', () => {
    expect(describe_('*/10 * * * * *')).toBe('Every 10 seconds');
    expect(describe_('* * * * * *')).toBe('Every second');
    expect(describe_('5 0 9 * * *')).toBe('At second 5, at 09:00, every day');
    expect(describe_('0 0 9 * * *')).toBe('At 09:00, every day');
  });
});

describe('nextRuns', () => {
  it('lists runs strictly after the start time', () => {
    expect(runs('*/15 * * * *', '2025-01-01T00:15:00Z')).toEqual([
      '2025-01-01 Wed 00:30:00',
      '2025-01-01 Wed 00:45:00',
      '2025-01-01 Wed 01:00:00',
      '2025-01-01 Wed 01:15:00',
    ]);
  });

  it('skips weekends for a weekday schedule', () => {
    expect(runs('0 9 * * 1-5', '2025-01-03T10:00:00Z', 2)).toEqual(['2025-01-06 Mon 09:00:00', '2025-01-07 Tue 09:00:00']);
  });

  it('matches either day field when both are restricted', () => {
    expect(runs('0 0 13 * 5', '2025-01-01T00:00:00Z')).toEqual([
      '2025-01-03 Fri 00:00:00',
      '2025-01-10 Fri 00:00:00',
      '2025-01-13 Mon 00:00:00',
      '2025-01-17 Fri 00:00:00',
    ]);
  });

  it('waits for the next leap day', () => {
    expect(runs('0 0 29 2 *', '2025-01-01T00:00:00Z', 1)).toEqual(['2028-02-29 Tue 00:00:00']);
  });

  it('runs every n seconds when the schedule has a seconds field', () => {
    expect(runs('*/20 * * * * *', '2025-01-01T00:00:00Z', 3)).toEqual([
      '2025-01-01 Wed 00:00:20',
      '2025-01-01 Wed 00:00:40',
      '2025-01-01 Wed 00:01:00',
    ]);
  });

  it('returns nothing for a date that never happens', () => {
    expect(runs('0 0 31 2 *', '2025-01-01T00:00:00Z')).toEqual([]);
  });

  it('reads local runs on the local wall clock', () => {
    const from = new Date(2025, 5, 10, 8, 59, 30);
    const [first] = nextRuns(parseCron('0 9 * * *'), from, 1, 'local');
    expect(first.getHours()).toBe(9);
    expect(first.getMinutes()).toBe(0);
    expect(first.getDate()).toBe(10);
  });
});

describe('formatRun', () => {
  it('omits seconds unless asked', () => {
    const date = new Date('2025-01-06T09:30:15Z');
    expect(formatRun(date, 'utc', false)).toBe('2025-01-06 Mon 09:30');
    expect(formatRun(date, 'utc', true)).toBe('2025-01-06 Mon 09:30:15');
  });
});

describe('AWS EventBridge cron', () => {
  const aws = (expression: string): string => describeCron(parseCron(expression, 'aws'));
  const awsRuns = (expression: string, from: string, count = 3): string[] =>
    nextRuns(parseCron(expression, 'aws'), new Date(from), count, 'utc').map(date => formatRun(date, 'utc', false));

  it('reads minutes first and a year last, with weekdays 1-7 from Sunday', () => {
    const schedule = parseCron('0/15 8 ? * 2-6 *', 'aws');
    expect(schedule.hasSeconds).toBeFalse();
    expect([...schedule.minutes]).toEqual([0, 15, 30, 45]);
    expect([...schedule.hours]).toEqual([8]);
    expect([...schedule.daysOfWeek]).toEqual([1, 2, 3, 4, 5]);
    expect(schedule.years).toBeNull();
    expect([...parseCron('0 0 ? * SUN *', 'aws').daysOfWeek]).toEqual([0]);
    expect([...parseCron('0 0 1 1 ? 2030-2031', 'aws').years!]).toEqual([2030, 2031]);
  });

  it('describes and schedules an expression', () => {
    expect(aws('0 12 * * ? *')).toBe('At 12:00, every day');
    expect(aws('0 18 ? * MON-FRI *')).toBe('At 18:00, on Monday through Friday');
    expect(aws('0 12 1 * ? 2027')).toBe('At 12:00, on day 1 of the month, in 2027');
    expect(awsRuns('0 18 ? * 2-6 *', '2025-01-03T19:00:00Z')).toEqual(['2025-01-06 Mon 18:00', '2025-01-07 Tue 18:00', '2025-01-08 Wed 18:00']);
    expect(awsRuns('0 0 1 1 ? 2027,2029', '2025-06-01T00:00:00Z', 3)).toEqual(['2027-01-01 Fri 00:00', '2029-01-01 Mon 00:00']);
  });

  it('wants 6 fields and exactly one ? in the day fields', () => {
    expect(() => parseCron('0 12 * * ?', 'aws')).toThrowError(/6 fields/);
    expect(() => parseCron('0 12 * * * *', 'aws')).toThrowError(/must be "\?"/);
    expect(() => parseCron('0 12 ? * ? *', 'aws')).toThrowError(/only one/);
    expect(() => parseCron('? 12 * * ? *', 'aws')).toThrowError(/Minute/);
    expect(() => parseCron('0 12 ? * 0 *', 'aws')).toThrowError(/Day of week: 0 is outside 1-7/);
    expect(() => parseCron('0 12 * * ? 1969', 'aws')).toThrowError(/Year: 1969 is outside 1970-2199/);
  });

  it('keeps the unix reading of 6 fields as seconds first', () => {
    expect(parseCron('30 */20 * * * *').hasSeconds).toBeTrue();
  });
});
