export type NumberBase = 'auto' | 2 | 8 | 10 | 16;

export interface NumberInfo {
  readonly binary: string;
  readonly octal: string;
  readonly decimal: string;
  readonly hex: string;
  /** Bits needed for the size of the number, without the sign. */
  readonly bits: number;
  /** The value as bytes, most significant first, in hex. */
  readonly bytes: string;
}

const DIGITS: Readonly<Record<2 | 8 | 10 | 16, RegExp>> = {
  2: /^[01]+$/,
  8: /^[0-7]+$/,
  10: /^\d+$/,
  16: /^[0-9a-fA-F]+$/,
};
const PREFIXES: Readonly<Record<string, 2 | 8 | 16>> = { '0b': 2, '0o': 8, '0x': 16 };

/**
 * Reads an integer of any size. With base `auto`, a `0b`, `0o` or `0x` prefix picks the base and anything else is
 * decimal. Spaces and underscores in the digits are ignored. Throws an Error that says what is wrong.
 */
export function parseNumber(text: string, base: NumberBase): bigint {
  let digits = text.replace(/[\s_]/g, '');
  let negative = false;
  if (digits.startsWith('-') || digits.startsWith('+')) {
    negative = digits[0] === '-';
    digits = digits.slice(1);
  }
  let radix: 2 | 8 | 10 | 16 = base === 'auto' ? 10 : base;
  const prefix = PREFIXES[digits.slice(0, 2).toLowerCase()];
  if (prefix !== undefined && (base === 'auto' || base === prefix)) {
    radix = prefix;
    digits = digits.slice(2);
  }
  if (!digits) {
    throw new Error('Enter a number.');
  }
  if (!DIGITS[radix].test(digits)) {
    throw new Error(`"${digits}" is not a base ${radix} number.`);
  }
  const value = radix === 10 ? BigInt(digits) : BigInt(`${radix === 2 ? '0b' : radix === 8 ? '0o' : '0x'}${digits}`);
  return negative ? -value : value;
}

export function describeNumber(value: bigint): NumberInfo {
  const sign = value < 0n ? '-' : '';
  const magnitude = value < 0n ? -value : value;
  const hex = magnitude.toString(16);
  const padded = hex.length % 2 ? `0${hex}` : hex;
  return {
    binary: `${sign}0b${magnitude.toString(2)}`,
    octal: `${sign}0o${magnitude.toString(8)}`,
    decimal: value.toString(10),
    hex: `${sign}0x${hex}`,
    bits: magnitude === 0n ? 1 : magnitude.toString(2).length,
    bytes: (padded.match(/../g) ?? []).join(' '),
  };
}

export function formatNumberInfo(info: NumberInfo): string {
  return [
    `Binary:   ${info.binary}`,
    `Octal:    ${info.octal}`,
    `Decimal:  ${info.decimal}`,
    `Hex:      ${info.hex}`,
    `Bits:     ${info.bits}`,
    `Bytes:    ${info.bytes}`,
  ].join('\n');
}
