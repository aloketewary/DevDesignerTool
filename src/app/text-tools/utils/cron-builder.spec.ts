import { parseCron } from './cron';
import { buildCron, convertCronState, defaultCronState, readCron } from './cron-builder';

const YEAR = 2026;
const build = (format: 'unix' | 'aws', text: string): string => {
  const state = readCron(format, text, YEAR);
  expect(state).withContext(text).not.toBeNull();
  return buildCron(format, state!, YEAR).expression;
};

describe('cron builder', () => {
  it('builds all-every as * for unix and with ? and a year for aws', () => {
    expect(buildCron('unix', defaultCronState('unix', YEAR), YEAR).expression).toBe('* * * * *');
    expect(buildCron('aws', defaultCronState('aws', YEAR), YEAR).expression).toBe('* * * * ? *');
  });

  it('reads an expression back to the same text', () => {
    for (const text of ['*/15 9-17 * * 1-5', '0 0 1,15 * *', '5/20 */2 * 1-3 *', '30 9 * * 0,6']) {
      expect(build('unix', text)).toBe(text);
    }
    for (const text of ['5/15 * * * ? *', '0 18 ? * 2-6 *', '0 12 1 * ? 2026,2028', '0 0 ? 1,3 7 2027-2030']) {
      expect(build('aws', text)).toBe(text);
    }
    expect(build('unix', '0 9 * JAN-MAR MON-FRI')).toBe('0 9 * 1-3 1-5');
  });

  it('keeps a range with equal ends as a range', () => {
    expect(build('unix', '5-5 * * * *')).toBe('5-5 * * * *');
  });

  it('turns the free day field of an aws expression into ?', () => {
    expect(build('aws', '0 9 15 * ? *')).toBe('0 9 15 * ? *');
    expect(build('aws', '0 9 ? * MON *')).toBe('0 9 ? * 2 *');
  });

  it('keeps the day of week when both days are set for aws', () => {
    const state = readCron('aws', '0 9 15 * ? *', YEAR)!;
    const both = { ...state, dayOfWeek: { ...state.dayOfWeek, mode: 'list' as const, values: [2] } };
    const result = buildCron('aws', both, YEAR);
    expect(result.expression).toBe('0 9 ? * 2 *');
    expect(result.dayConflict).toBeTrue();
  });

  it('returns null for text the builder cannot show', () => {
    expect(readCron('unix', '0 0 * * * *', YEAR)).toBeNull();
    expect(readCron('unix', '1-30/5 * * * *', YEAR)).toBeNull();
    expect(readCron('unix', '61 * * * *', YEAR)).toBeNull();
    expect(readCron('unix', '* * * * */2', YEAR)).toBeNull();
    expect(readCron('aws', '0 9 ? * 6L *', YEAR)).toBeNull();
    expect(readCron('aws', '0 9 * * *', YEAR)).toBeNull();
    expect(readCron('aws', '0 9 ? * 1 1999', YEAR)).toBeNull();
  });

  it('reads 7 as Sunday in unix', () => {
    expect(build('unix', '0 0 * * 7')).toBe('0 0 * * 0');
  });

  it('shifts weekdays when the format changes', () => {
    const unix = readCron('unix', '0 9 * * 1-5', YEAR)!;
    const aws = convertCronState(unix, 'aws', YEAR);
    expect(buildCron('aws', aws, YEAR).expression).toBe('0 9 ? * 2-6 *');
    const back = convertCronState(aws, 'unix', YEAR);
    expect(buildCron('unix', back, YEAR).expression).toBe('0 9 * * 1-5');
  });

  it('builds expressions the parser accepts', () => {
    expect(() => parseCron(buildCron('aws', readCron('aws', '5/10 8-18 ? 1,6 2-6 2027,2028', YEAR)!, YEAR).expression, 'aws')).not.toThrow();
    expect(() => parseCron(buildCron('unix', readCron('unix', '*/10 8-18 1,15 * *', YEAR)!, YEAR).expression)).not.toThrow();
  });
});
