import { decodeJwt, describeTime, parseTime } from './dev-tools';

describe('JWT decoder', () => {
  // header {"alg":"HS256","typ":"JWT"}, payload {"sub":"42","iat":1700000000,"exp":1700003600}
  const token = [
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
    'eyJzdWIiOiI0MiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxNzAwMDAzNjAwfQ',
    'signature',
  ].join('.');

  it('decodes the header and payload', () => {
    const decoded = decodeJwt(token, 1700000000000);
    expect(decoded.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(decoded.payload).toEqual({ sub: '42', iat: 1700000000, exp: 1700003600 });
  });

  it('converts iat and exp to dates and marks an expired token', () => {
    const decoded = decodeJwt(token, 1700000000000);
    expect(decoded.times.map(time => time.claim)).toEqual(['iat', 'exp']);
    expect(decoded.times[0].iso).toBe('2023-11-14T22:13:20.000Z');
    expect(decoded.times[1].expired).toBeFalse();
    expect(decodeJwt(token, 1800000000000).times[1].expired).toBeTrue();
  });

  it('rejects text that is not a three-part token', () => {
    expect(() => decodeJwt('abc.def')).toThrowError(/three dot-separated parts/);
  });
});

describe('timestamp converter', () => {
  it('reads seconds, milliseconds and date strings', () => {
    expect(parseTime('1700000000')).toBe(1700000000000);
    expect(parseTime('1700000000123')).toBe(1700000000123);
    expect(parseTime('2023-11-14T22:13:20Z')).toBe(1700000000000);
  });

  it('returns null for empty or unrecognized input', () => {
    expect(parseTime('')).toBeNull();
    expect(parseTime('not a time')).toBeNull();
  });

  it('describes a time in ISO, UTC and seconds', () => {
    const info = describeTime(1700000000123);
    expect(info.iso).toBe('2023-11-14T22:13:20.123Z');
    expect(info.utc).toBe('Tue, 14 Nov 2023 22:13:20 GMT');
    expect(info.seconds).toBe(1700000000);
  });
});
