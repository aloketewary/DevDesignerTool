import { cidrInfo, describeCount, parseCidr, rangeContains, splitCidr } from './cidr';

const info = (text: string) => cidrInfo(parseCidr(text));

describe('cidr IPv4', () => {
  it('works out a /24', () => {
    const result = info('192.168.1.0/24');
    expect(result.network).toBe('192.168.1.0');
    expect(result.broadcast).toBe('192.168.1.255');
    expect(result.firstUsable).toBe('192.168.1.1');
    expect(result.lastUsable).toBe('192.168.1.254');
    expect(result.total).toBe(256n);
    expect(result.usable).toBe(254n);
    expect(result.netmask).toBe('255.255.255.0');
    expect(result.netmaskBinary).toBe('11111111.11111111.11111111.00000000');
    expect(result.wildcard).toBe('0.0.0.255');
    expect(result.kind).toBe('Private (RFC 1918)');
    expect(result.cidr).toBe('192.168.1.0/24');
  });

  it('moves a host address to its network and keeps the address as typed', () => {
    const result = info('10.1.2.3/8');
    expect(result.address).toBe('10.1.2.3');
    expect(result.network).toBe('10.0.0.0');
    expect(result.broadcast).toBe('10.255.255.255');
    expect(result.usable).toBe(16777214n);
  });

  it('handles a non-octet boundary', () => {
    const result = info('172.20.5.77/27');
    expect(result.network).toBe('172.20.5.64');
    expect(result.broadcast).toBe('172.20.5.95');
    expect(result.usable).toBe(30n);
    expect(result.kind).toBe('Private (RFC 1918)');
  });

  it('uses both addresses of a /31 and has no broadcast', () => {
    const result = info('10.0.0.0/31');
    expect(result.firstUsable).toBe('10.0.0.0');
    expect(result.lastUsable).toBe('10.0.0.1');
    expect(result.usable).toBe(2n);
    expect(result.broadcast).toBeNull();
    expect(result.note).toContain('point-to-point');
  });

  it('treats a bare address and a /32 as one host', () => {
    const result = info('8.8.8.8');
    expect(result.prefix).toBe(32);
    expect(result.usable).toBe(1n);
    expect(result.firstUsable).toBe('8.8.8.8');
    expect(result.lastUsable).toBe('8.8.8.8');
    expect(result.kind).toBe('Public');
  });

  it('handles /0 and says it spans several address types', () => {
    const result = info('0.0.0.0/0');
    expect(result.total).toBe(4294967296n);
    expect(result.netmask).toBe('0.0.0.0');
    expect(result.wildcard).toBe('255.255.255.255');
    expect(result.kind).toBe('Spans several address types');
  });

  it('names special blocks', () => {
    expect(info('127.0.0.1').kind).toBe('Loopback');
    expect(info('169.254.10.1/16').kind).toBe('Link-local');
    expect(info('100.64.0.0/10').kind).toContain('carrier-grade NAT');
    expect(info('224.0.0.0/24').kind).toBe('Multicast');
    expect(info('203.0.113.0/24').kind).toBe('Documentation (TEST-NET-3)');
    expect(info('172.32.0.0/16').kind).toBe('Public');
    expect(info('172.16.0.0/11').kind).toBe('Spans several address types');
  });

  it('reads a dotted netmask after a slash or a space', () => {
    expect(parseCidr('192.168.1.5/255.255.255.0').prefix).toBe(24);
    expect(parseCidr('192.168.1.5 255.255.255.0').prefix).toBe(24);
    expect(parseCidr('10.0.0.0 255.0.0.0').prefix).toBe(8);
    expect(parseCidr('10.0.0.0/255.255.255.255').prefix).toBe(32);
    expect(parseCidr('10.0.0.0/0.0.0.0').prefix).toBe(0);
  });

  it('rejects bad input with a message', () => {
    expect(() => parseCidr('')).toThrowError(/Enter an address/);
    expect(() => parseCidr('256.1.1.1')).toThrowError(/above 255/);
    expect(() => parseCidr('1.2.3')).toThrowError(/four numbers/);
    expect(() => parseCidr('1.2.3.x')).toThrowError(/not a valid IPv4 number/);
    expect(() => parseCidr('01.2.3.4')).toThrowError(/Leading zeros/);
    expect(() => parseCidr('1.2.3.4/33')).toThrowError(/too long/);
    expect(() => parseCidr('1.2.3.4/abc')).toThrowError(/not a prefix length/);
    expect(() => parseCidr('1.2.3.4 255.0.255.0')).toThrowError(/not a valid netmask/);
    expect(() => parseCidr('1.2.3.4/8/9')).toThrowError(/at most one slash/);
  });
});

describe('cidr IPv6', () => {
  it('works out a /32', () => {
    const result = info('2001:db8::/32');
    expect(result.network).toBe('2001:db8::');
    expect(result.firstUsable).toBe('2001:db8::');
    expect(result.lastUsable).toBe('2001:db8:ffff:ffff:ffff:ffff:ffff:ffff');
    expect(result.total).toBe(79228162514264337593543950336n);
    expect(result.broadcast).toBeNull();
    expect(result.netmask).toBeNull();
    expect(result.kind).toBe('Documentation');
  });

  it('shortens and expands an address', () => {
    const result = info('2001:0DB8:0:0:0:0:0:1/64');
    expect(result.address).toBe('2001:db8::1');
    expect(result.expanded).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(result.network).toBe('2001:db8::');
    expect(result.cidr).toBe('2001:db8::/64');
  });

  it('compresses the longest run of zero groups, the first on a tie, and never a single group', () => {
    expect(info('2001:db8:0:0:1:0:0:1').address).toBe('2001:db8::1:0:0:1');
    expect(info('2001:db8:0:1:1:1:1:1').address).toBe('2001:db8:0:1:1:1:1:1');
    expect(info('0:0:0:0:0:0:0:0').address).toBe('::');
    expect(info('0:0:0:0:0:0:0:1').address).toBe('::1');
    expect(info('1:0:0:0:0:0:0:0').address).toBe('1::');
  });

  it('reads an embedded IPv4 tail', () => {
    const result = info('::ffff:192.0.2.1');
    expect(result.address).toBe('::ffff:c000:201');
    expect(result.kind).toBe('IPv4-mapped address');
  });

  it('names special blocks', () => {
    expect(info('::1').kind).toBe('Loopback');
    expect(info('::').kind).toBe('Unspecified address');
    expect(info('fe80::1/64').kind).toBe('Link-local');
    expect(info('fd12:3456::/48').kind).toBe('Unique local (private)');
    expect(info('ff02::1').kind).toBe('Multicast');
    expect(info('2606:4700::/32').kind).toBe('Global unicast (public)');
    expect(info('::/0').kind).toBe('Spans several address types');
  });

  it('treats a bare address as a /128', () => {
    const result = info('2001:db8::5');
    expect(result.prefix).toBe(128);
    expect(result.usable).toBe(1n);
    expect(result.note).toContain('single host');
  });

  it('rejects bad input with a message', () => {
    expect(() => parseCidr('1::2::3')).toThrowError(/only once/);
    expect(() => parseCidr('12345::1')).toThrowError(/not a valid IPv6 group/);
    expect(() => parseCidr('1:2:3:4:5:6:7')).toThrowError(/eight groups/);
    expect(() => parseCidr('1:2:3:4:5:6:7:8:9')).toThrowError(/eight groups/);
    expect(() => parseCidr('1:2:3:4::5:6:7:8')).toThrowError(/Too many groups/);
    expect(() => parseCidr('fe80::1%eth0')).toThrowError(/Zone IDs/);
    expect(() => parseCidr('2001:db8::/129')).toThrowError(/too long/);
    expect(() => parseCidr('2001:db8:: ffff::')).toThrowError(/with a slash/);
    expect(() => parseCidr(':1')).toThrowError(/not a valid IPv6 group/);
  });
});

describe('describeCount', () => {
  it('adds separators and the power of two for large powers', () => {
    expect(describeCount(256n)).toBe('256');
    expect(describeCount(1048576n)).toBe('1,048,576');
    expect(describeCount(4294967296n)).toBe('4,294,967,296 (2^32)');
    expect(describeCount(1n << 64n)).toBe('18,446,744,073,709,551,616 (2^64)');
    expect(describeCount((1n << 64n) + 1n)).toBe('18,446,744,073,709,551,617');
  });
});

describe('splitCidr', () => {
  it('splits a /24 into four /26', () => {
    const result = splitCidr(parseCidr('192.168.0.0/24'), 26);
    expect(result.count).toBe(4n);
    expect(result.subnets).toEqual(['192.168.0.0/26', '192.168.0.64/26', '192.168.0.128/26', '192.168.0.192/26']);
    expect(result.truncated).toBeFalse();
  });

  it('starts from the network when a host address is given', () => {
    expect(splitCidr(parseCidr('10.1.2.3/16'), 17).subnets).toEqual(['10.1.0.0/17', '10.1.128.0/17']);
  });

  it('cuts a long list and says so', () => {
    const result = splitCidr(parseCidr('2001:db8::/48'), 64);
    expect(result.count).toBe(65536n);
    expect(result.subnets.length).toBe(64);
    expect(result.subnets[1]).toBe('2001:db8:0:1::/64');
    expect(result.truncated).toBeTrue();
  });

  it('rejects a prefix that does not split the range', () => {
    expect(() => splitCidr(parseCidr('10.0.0.0/24'), 24)).toThrowError(/Choose a prefix from \/25 to \/32/);
    expect(() => splitCidr(parseCidr('10.0.0.0/24'), 33)).toThrowError(/Choose a prefix/);
    expect(() => splitCidr(parseCidr('10.0.0.0/24'), NaN)).toThrowError(/Choose a prefix/);
  });
});

describe('rangeContains', () => {
  it('checks an address against a range', () => {
    const range = parseCidr('10.0.0.0/8');
    expect(rangeContains(range, '10.5.5.5')).toBeTrue();
    expect(rangeContains(range, ' 11.0.0.1 ')).toBeFalse();
    expect(rangeContains(parseCidr('2001:db8::/32'), '2001:db8:1::1')).toBeTrue();
    expect(rangeContains(parseCidr('2001:db8::/32'), '2001:db9::1')).toBeFalse();
  });

  it('throws for the wrong IP version or a bad address', () => {
    expect(() => rangeContains(parseCidr('10.0.0.0/8'), '::1')).toThrowError(/IPv6 address, but the range is IPv4/);
    expect(() => rangeContains(parseCidr('10.0.0.0/8'), '10.0.0')).toThrowError(/four numbers/);
  });
});
