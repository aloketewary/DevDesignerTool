/** A parsed address with its prefix length. `address` keeps the host bits that were typed. */
export interface Cidr {
  readonly version: 4 | 6;
  readonly bits: 32 | 128;
  readonly address: bigint;
  readonly prefix: number;
}

export interface CidrInfo {
  readonly version: 4 | 6;
  readonly prefix: number;
  /** The address as typed, written in its shortest form. */
  readonly address: string;
  /** IPv6 only: all eight groups, four digits each. */
  readonly expanded: string | null;
  readonly network: string;
  /** `network/prefix`. */
  readonly cidr: string;
  /** IPv4 only, and only for /30 and shorter. */
  readonly broadcast: string | null;
  readonly netmask: string | null;
  readonly netmaskBinary: string | null;
  readonly wildcard: string | null;
  /** First and last address that a host can use. For IPv6 these are the first and last address of the range. */
  readonly firstUsable: string;
  readonly lastUsable: string;
  readonly total: bigint;
  readonly usable: bigint;
  /** What kind of address block this is, such as "Private (RFC 1918)". */
  readonly kind: string;
  /** A short remark for prefixes that behave differently, or null. */
  readonly note: string | null;
}

export interface SplitResult {
  readonly count: bigint;
  readonly subnets: string[];
  readonly truncated: boolean;
}

const V4_BITS = 32;
const V6_BITS = 128;

function fullMask(bits: number): bigint {
  return (1n << BigInt(bits)) - 1n;
}

/** The network mask as a number: `prefix` one bits followed by zero bits. */
function maskOf(bits: number, prefix: number): bigint {
  return fullMask(bits) ^ fullMask(bits - prefix);
}

function parseIpv4(text: string): bigint {
  const parts = text.split('.');
  if (parts.length !== 4) {
    throw new Error(`"${text}" is not an IPv4 address. It needs four numbers separated by dots.`);
  }
  let value = 0n;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      throw new Error(`"${part}" is not a valid IPv4 number in ${text}.`);
    }
    if (part.length > 1 && part.startsWith('0')) {
      throw new Error(`Leading zeros are not allowed in ${text}, because some tools read them as octal.`);
    }
    const octet = Number(part);
    if (octet > 255) {
      throw new Error(`${octet} is above 255 in ${text}.`);
    }
    value = (value << 8n) | BigInt(octet);
  }
  return value;
}

function parseIpv6(text: string): bigint {
  if (text.includes('%')) {
    throw new Error('Zone IDs such as %eth0 are not supported. Remove the part after the percent sign.');
  }
  let work = text;
  if (text.includes('.')) {
    const cut = text.lastIndexOf(':');
    const embedded = parseIpv4(text.slice(cut + 1));
    work = `${text.slice(0, cut + 1)}${(embedded >> 16n).toString(16)}:${(embedded & 0xffffn).toString(16)}`;
  }
  const halves = work.split('::');
  if (halves.length > 2) {
    throw new Error('An IPv6 address can use "::" only once.');
  }
  const split = (part: string): string[] => (part === '' ? [] : part.split(':'));
  const left = split(halves[0]);
  const right = halves.length === 2 ? split(halves[1]) : [];
  for (const group of [...left, ...right]) {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) {
      throw new Error(`"${group}" is not a valid IPv6 group. Use one to four hex digits.`);
    }
  }
  const count = left.length + right.length;
  if (halves.length === 1 ? count !== 8 : count > 7) {
    throw new Error(halves.length === 1 ? 'An IPv6 address needs eight groups, or "::" to stand for zero groups.' : 'Too many groups in this IPv6 address.');
  }
  const groups = [...left, ...new Array<string>(8 - count).fill('0'), ...right];
  return groups.reduce((value, group) => (value << 16n) | BigInt(parseInt(group, 16)), 0n);
}

function formatIpv4(value: bigint): string {
  return [24n, 16n, 8n, 0n].map(shift => String((value >> shift) & 0xffn)).join('.');
}

function ipv6Groups(value: bigint): number[] {
  return Array.from({ length: 8 }, (_, index) => Number((value >> BigInt((7 - index) * 16)) & 0xffffn));
}

/** Writes IPv6 the way RFC 5952 recommends: lowercase, no leading zeros, the longest run of zero groups as "::". */
function formatIpv6(value: bigint): string {
  const groups = ipv6Groups(value);
  let bestStart = -1;
  let bestLength = 0;
  for (let index = 0; index < groups.length; ) {
    if (groups[index] !== 0) {
      index++;
      continue;
    }
    let end = index;
    while (end < groups.length && groups[end] === 0) {
      end++;
    }
    if (end - index > bestLength) {
      bestStart = index;
      bestLength = end - index;
    }
    index = end;
  }
  const hex = groups.map(group => group.toString(16));
  if (bestLength < 2) {
    return hex.join(':');
  }
  return `${hex.slice(0, bestStart).join(':')}::${hex.slice(bestStart + bestLength).join(':')}`;
}

function format(version: 4 | 6, value: bigint): string {
  return version === 4 ? formatIpv4(value) : formatIpv6(value);
}

function parseNetmask(text: string): number {
  const mask = parseIpv4(text);
  const inverted = mask ^ fullMask(V4_BITS);
  if ((inverted & (inverted + 1n)) !== 0n) {
    throw new Error(`${text} is not a valid netmask. Its one bits must come first, as in 255.255.255.0.`);
  }
  return V4_BITS - inverted.toString(2).replace(/^0$/, '').length;
}

/**
 * Reads `192.168.1.0/24`, `192.168.1.5 255.255.255.0`, `10.0.0.0/255.0.0.0`, `2001:db8::/32` or a bare address
 * (a /32 or /128). Throws an Error that says what is wrong.
 */
export function parseCidr(text: string): Cidr {
  const value = text.trim();
  if (!value) {
    throw new Error('Enter an address such as 192.168.1.0/24 or 2001:db8::/32.');
  }
  const match = /^([^\s/]+)(?:\s*\/\s*([^\s/]+)|\s+([^\s/]+))?$/.exec(value);
  if (!match) {
    throw new Error('Write the address and prefix as 192.168.1.0/24, with at most one slash.');
  }
  const [, addressText, slash, spaced] = match;
  const maskText = slash ?? spaced;
  const version = addressText.includes(':') ? 6 : 4;
  const bits = version === 4 ? V4_BITS : V6_BITS;
  if (version === 6 && spaced !== undefined) {
    throw new Error('Write an IPv6 prefix with a slash, as in 2001:db8::/32.');
  }
  const address = version === 4 ? parseIpv4(addressText) : parseIpv6(addressText);
  let prefix = bits;
  if (maskText !== undefined) {
    if (/^\d+$/.test(maskText)) {
      prefix = Number(maskText);
    } else if (version === 4 && maskText.includes('.')) {
      prefix = parseNetmask(maskText);
    } else {
      throw new Error(`"${maskText}" is not a prefix length. Use a number from 0 to ${bits}.`);
    }
    if (prefix > bits) {
      throw new Error(`The prefix /${prefix} is too long. IPv${version} allows 0 to ${bits}.`);
    }
  }
  return { version, bits, address, prefix };
}

interface Block {
  readonly cidr: Cidr;
  readonly label: string;
  readonly start: bigint;
  readonly end: bigint;
}

function block(text: string, label: string): Block {
  const cidr = parseCidr(text);
  const start = cidr.address & maskOf(cidr.bits, cidr.prefix);
  return { cidr, label, start, end: start | fullMask(cidr.bits - cidr.prefix) };
}

const BLOCKS_V4: readonly Block[] = [
  block('0.0.0.0/8', 'This network (unspecified)'),
  block('10.0.0.0/8', 'Private (RFC 1918)'),
  block('100.64.0.0/10', 'Shared address space for carrier-grade NAT (RFC 6598)'),
  block('127.0.0.0/8', 'Loopback'),
  block('169.254.0.0/16', 'Link-local'),
  block('172.16.0.0/12', 'Private (RFC 1918)'),
  block('192.0.0.0/24', 'IETF protocol assignments'),
  block('192.0.2.0/24', 'Documentation (TEST-NET-1)'),
  block('192.168.0.0/16', 'Private (RFC 1918)'),
  block('198.18.0.0/15', 'Benchmark testing'),
  block('198.51.100.0/24', 'Documentation (TEST-NET-2)'),
  block('203.0.113.0/24', 'Documentation (TEST-NET-3)'),
  block('224.0.0.0/4', 'Multicast'),
  block('240.0.0.0/4', 'Reserved for future use'),
];

const BLOCKS_V6: readonly Block[] = [
  block('::/128', 'Unspecified address'),
  block('::1/128', 'Loopback'),
  block('::ffff:0:0/96', 'IPv4-mapped address'),
  block('64:ff9b::/96', 'NAT64 translation (RFC 6052)'),
  block('2000::/3', 'Global unicast (public)'),
  block('2001::/32', 'Teredo tunnel'),
  block('2001:db8::/32', 'Documentation'),
  block('2002::/16', '6to4 tunnel'),
  block('fc00::/7', 'Unique local (private)'),
  block('fe80::/10', 'Link-local'),
  block('ff00::/8', 'Multicast'),
];

/** The most specific known block that holds the whole range, or a note when the range spans several or none. */
function kindOf(version: 4 | 6, start: bigint, end: bigint): string {
  const blocks = version === 4 ? BLOCKS_V4 : BLOCKS_V6;
  const holding = blocks
    .filter(item => item.start <= start && item.end >= end)
    .sort((a, b) => b.cidr.prefix - a.cidr.prefix)[0];
  if (holding) {
    return holding.label;
  }
  if (blocks.some(item => item.start <= end && item.end >= start)) {
    return 'Spans several address types';
  }
  return version === 4 ? 'Public' : 'Reserved or not yet assigned';
}

/** Everything a subnet calculator shows for one address and prefix. */
export function cidrInfo(cidr: Cidr): CidrInfo {
  const { version, bits, prefix } = cidr;
  const mask = maskOf(bits, prefix);
  const network = cidr.address & mask;
  const last = network | fullMask(bits - prefix);
  const total = 1n << BigInt(bits - prefix);
  let firstUsable = network;
  let lastUsable = last;
  let usable = total;
  let note: string | null = null;
  if (version === 4 && prefix <= 30) {
    firstUsable = network + 1n;
    lastUsable = last - 1n;
    usable = total - 2n;
  } else if (version === 4 && prefix === 31) {
    note = 'A /31 has no network or broadcast address. Both addresses can be used, for a point-to-point link (RFC 3021).';
  } else if (prefix === bits) {
    note = `A /${bits} is a single host.`;
  }
  return {
    version,
    prefix,
    address: format(version, cidr.address),
    expanded: version === 6 ? ipv6Groups(cidr.address).map(group => group.toString(16).padStart(4, '0')).join(':') : null,
    network: format(version, network),
    cidr: `${format(version, network)}/${prefix}`,
    broadcast: version === 4 && prefix <= 30 ? formatIpv4(last) : null,
    netmask: version === 4 ? formatIpv4(mask) : null,
    netmaskBinary: version === 4 ? [24n, 16n, 8n, 0n].map(shift => ((mask >> shift) & 0xffn).toString(2).padStart(8, '0')).join('.') : null,
    wildcard: version === 4 ? formatIpv4(mask ^ fullMask(V4_BITS)) : null,
    firstUsable: format(version, firstUsable),
    lastUsable: format(version, lastUsable),
    total,
    usable,
    kind: kindOf(version, network, last),
    note,
  };
}

/** A count with thousands separators, plus its power of two when it is one and is large: `2^64`. */
export function describeCount(value: bigint): string {
  const text = value.toLocaleString('en-US');
  const isPower = value > 0n && (value & (value - 1n)) === 0n;
  const exponent = value.toString(2).length - 1;
  return isPower && exponent >= 32 ? `${text} (2^${exponent})` : text;
}

/** Lists the subnets of `cidr` at a longer prefix, up to `limit` of them. Throws when the prefix does not fit. */
export function splitCidr(cidr: Cidr, newPrefix: number, limit = 64): SplitResult {
  if (!Number.isInteger(newPrefix) || newPrefix <= cidr.prefix || newPrefix > cidr.bits) {
    throw new Error(`Choose a prefix from /${cidr.prefix + 1} to /${cidr.bits} to split /${cidr.prefix}.`);
  }
  const network = cidr.address & maskOf(cidr.bits, cidr.prefix);
  const count = 1n << BigInt(newPrefix - cidr.prefix);
  const size = 1n << BigInt(cidr.bits - newPrefix);
  const shown = count < BigInt(limit) ? Number(count) : limit;
  const subnets = Array.from({ length: shown }, (_, index) => `${format(cidr.version, network + BigInt(index) * size)}/${newPrefix}`);
  return { count, subnets, truncated: count > BigInt(shown) };
}

/** Whether `addressText` lies in the range of `cidr`. Throws when it is not an address of the same IP version. */
export function rangeContains(cidr: Cidr, addressText: string): boolean {
  const text = addressText.trim();
  const version = text.includes(':') ? 6 : 4;
  if (version !== cidr.version) {
    throw new Error(`${text} is an IPv${version} address, but the range is IPv${cidr.version}.`);
  }
  const address = version === 4 ? parseIpv4(text) : parseIpv6(text);
  return (address & maskOf(cidr.bits, cidr.prefix)) === (cidr.address & maskOf(cidr.bits, cidr.prefix));
}
