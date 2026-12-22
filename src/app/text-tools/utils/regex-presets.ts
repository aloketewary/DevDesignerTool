export interface RegexPreset {
  /** Suffix of the `TEXT.REGEX.EX_*` label key. */
  readonly id: string;
  readonly pattern: string;
  readonly flags: string;
  /** Text that shows what the pattern matches. It fills the text box when that is empty. */
  readonly sample: string;
}

const HEX4 = '[0-9a-f]{1,4}';

/** Patterns developers reach for often. Each one is anchored with word boundaries so it works inside longer text. */
export const REGEX_PRESETS: readonly RegexPreset[] = [
  {
    id: 'uuid',
    pattern: '\\b[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\b',
    flags: 'gi',
    sample: 'id 3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b11 is v4\nid 3f2b8c1e-5d4a-1b7e-9c10-2a6f8d9e0b11 is not (version 1)',
  },
  {
    id: 'isodate',
    pattern: '\\b(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])\\b',
    flags: 'g',
    sample: 'Released 2024-05-01, patched 2024-13-40, closed 2025-02-28.',
  },
  {
    id: 'isodatetime',
    pattern:
      '\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])T(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z|[+-](?:[01]\\d|2[0-3]):?[0-5]\\d)?(?![\\w:])',
    flags: 'g',
    sample: 'start=2024-05-01T09:30:00Z end=2024-05-01T11:45:12.250+05:30 bad=2024-05-01T25:00',
  },
  {
    id: 'semver',
    pattern:
      '(?<![\\d.])(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<prerelease>(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\\+(?<build>[0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*))?(?![\\w.+-])',
    flags: 'g',
    sample: 'v1.2.3 1.10.0-beta.2 2.0.0-rc.1+build.5 01.2.3 1.2',
  },
  {
    id: 'ipv4',
    pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b',
    flags: 'g',
    sample: 'gateway 192.168.0.1, dns 8.8.8.8, bad 256.1.1.1',
  },
  {
    id: 'ipv6',
    pattern: `(?<![\\w:])(?:(?:${HEX4}:){7}${HEX4}|(?:${HEX4}:){1,7}:|(?:${HEX4}:){1,6}:${HEX4}|(?:${HEX4}:){1,5}(?::${HEX4}){1,2}|(?:${HEX4}:){1,4}(?::${HEX4}){1,3}|(?:${HEX4}:){1,3}(?::${HEX4}){1,4}|(?:${HEX4}:){1,2}(?::${HEX4}){1,5}|${HEX4}:(?::${HEX4}){1,6}|:(?:(?::${HEX4}){1,7}|:))(?![\\w:])`,
    flags: 'gi',
    sample: 'loopback ::1, doc 2001:db8::8a2e:370:7334, full 2001:0db8:85a3:0000:0000:8a2e:0370:7334, bad 2001:db8:::1',
  },
  { id: 'email', pattern: '[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+', flags: 'g', sample: 'Write to ada@example.com or support@mail.example.co.uk, not ada@localhost.' },
  { id: 'url', pattern: 'https?:\\/\\/[^\\s/$.?#][^\\s]*', flags: 'gi', sample: 'Docs at https://example.com/docs?page=2#top and http://localhost:4200/app.' },
  { id: 'hex', pattern: '#(?:[0-9a-f]{3}){1,2}\\b', flags: 'gi', sample: 'color: #fff; background: #1A2b3C; bad: #12345' },
];
