import { describeNumber, formatNumberInfo, parseNumber } from './number-base';

describe('parseNumber', () => {
  it('reads decimal by default, and the prefix in auto mode', () => {
    expect(parseNumber('255', 'auto')).toBe(255n);
    expect(parseNumber('0xFF', 'auto')).toBe(255n);
    expect(parseNumber('0b1111_1111', 'auto')).toBe(255n);
    expect(parseNumber('0o377', 'auto')).toBe(255n);
  });

  it('reads the chosen base, with or without its prefix', () => {
    expect(parseNumber('ff', 16)).toBe(255n);
    expect(parseNumber('0xff', 16)).toBe(255n);
    expect(parseNumber('1010', 2)).toBe(10n);
    expect(parseNumber('777', 8)).toBe(511n);
  });

  it('reads signs, spaces and big numbers', () => {
    expect(parseNumber(' -0x10 ', 'auto')).toBe(-16n);
    expect(parseNumber('+7', 'auto')).toBe(7n);
    expect(parseNumber('1 000 000', 10)).toBe(1000000n);
    expect(parseNumber('18446744073709551616', 'auto')).toBe(2n ** 64n);
    expect(parseNumber('0xFFFFFFFFFFFFFFFFFF', 'auto')).toBe(2n ** 72n - 1n);
  });

  it('says what is wrong', () => {
    expect(() => parseNumber('', 'auto')).toThrowError('Enter a number.');
    expect(() => parseNumber('0x', 'auto')).toThrowError('Enter a number.');
    expect(() => parseNumber('12', 2)).toThrowError('"12" is not a base 2 number.');
    expect(() => parseNumber('1g', 16)).toThrowError('"1g" is not a base 16 number.');
    expect(() => parseNumber('1.5', 'auto')).toThrowError(/base 10/);
  });
});

describe('describeNumber', () => {
  it('writes every base, the bit length and the bytes', () => {
    expect(describeNumber(255n)).toEqual({ binary: '0b11111111', octal: '0o377', decimal: '255', hex: '0xff', bits: 8, bytes: 'ff' });
    expect(describeNumber(256n)).toEqual(jasmine.objectContaining({ bits: 9, bytes: '01 00' }));
  });

  it('handles zero and negatives', () => {
    expect(describeNumber(0n)).toEqual({ binary: '0b0', octal: '0o0', decimal: '0', hex: '0x0', bits: 1, bytes: '00' });
    expect(describeNumber(-16n)).toEqual(jasmine.objectContaining({ binary: '-0b10000', hex: '-0x10', decimal: '-16' }));
  });

  it('formats as lines', () => {
    expect(formatNumberInfo(describeNumber(10n))).toBe(['Binary:   0b1010', 'Octal:    0o12', 'Decimal:  10', 'Hex:      0xa', 'Bits:     4', 'Bytes:    0a'].join('\n'));
  });
});
