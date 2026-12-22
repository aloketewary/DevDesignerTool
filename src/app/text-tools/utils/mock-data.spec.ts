import { validateAgainstSchema } from './json-schema';
import { mockData, mockRecords, MOCK_MAX_COUNT } from './mock-data';
import { generateFromPattern, Rng } from './mock-pattern';

const USERS = {
  type: 'object',
  required: ['id', 'username', 'email', 'age'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    username: { type: 'string', minLength: 5, maxLength: 12, pattern: '^[a-z][a-z0-9_]+$' },
    email: { type: 'string', format: 'email' },
    age: { type: 'integer', minimum: 18, maximum: 65 },
    active: { type: 'boolean' },
    role: { enum: ['admin', 'editor', 'viewer'] },
    tags: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 3, uniqueItems: true },
    createdAt: { type: 'string', format: 'date-time' },
    phone: { type: 'string', pattern: '^\\+1-\\d{3}-\\d{4}$' },
    address: { type: 'object', required: ['city'], properties: { city: { type: 'string' }, zip: { type: 'string', pattern: '^\\d{5}$' } } },
  },
};
const options = { count: 25, seed: 7 };

describe('mockRecords', () => {
  it('makes records that pass the schema they came from', async () => {
    for (const record of mockRecords(USERS, options)) {
      const check = await validateAgainstSchema(JSON.stringify(USERS), JSON.stringify(record));
      expect(check.kind).withContext(JSON.stringify(record)).toBe('valid');
    }
  });

  it('is repeatable for one seed and differs for another', () => {
    expect(mockRecords(USERS, options)).toEqual(mockRecords(USERS, options));
    expect(mockRecords(USERS, options)).not.toEqual(mockRecords(USERS, { ...options, seed: 8 }));
  });

  it('keeps the first records when the count grows', () => {
    expect(mockRecords(USERS, { count: 10, seed: 3 }).slice(0, 4)).toEqual(mockRecords(USERS, { count: 4, seed: 3 }));
  });

  it('makes emails, uuids, dates and phones in the format asked for', () => {
    for (const record of mockRecords(USERS, options) as Record<string, string>[]) {
      expect(record['email']).toMatch(/^[a-z0-9._]+@[a-z.]+\.[a-z]+$/);
      expect(record['id']).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(record['username']).toMatch(/^[a-z][a-z0-9_]{4,11}$/);
      if (record['createdAt']) {
        expect(record['createdAt']).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
        expect(Number.isNaN(Date.parse(record['createdAt']))).toBeFalse();
      }
      if (record['phone']) {
        expect(record['phone']).toMatch(/^\+1-\d{3}-\d{4}$/);
      }
    }
  });

  it('builds the email from the same person as the name fields', () => {
    for (const record of mockRecords(USERS, { count: 40, seed: 1 }) as Record<string, string>[]) {
      if (record['firstName'] && record['lastName']) {
        const local = record['email'].split('@')[0];
        expect(local).toContain(record['lastName'].toLowerCase());
      }
    }
  });

  it('keeps required fields and uses the id as a running number at the top level', () => {
    const records = mockRecords({ type: 'object', required: ['id', 'n'], properties: { id: { type: 'integer' }, n: { type: 'string' } } }, { count: 3, seed: 1 }) as { id: number }[];
    expect(records.map(record => record.id)).toEqual([1, 2, 3]);
  });

  it('respects string length together with a format', () => {
    const records = mockRecords({ type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email', maxLength: 22 } } }, { count: 40, seed: 5 }) as { email: string }[];
    for (const record of records) {
      expect(record.email.length).toBeLessThanOrEqual(22);
    }
  });

  it('pads and trims plain strings to the length limits', () => {
    const [record] = mockRecords({ type: 'object', required: ['note'], properties: { note: { type: 'string', minLength: 80, maxLength: 90 } } }, { count: 1, seed: 2 }) as { note: string }[];
    expect(record.note.length).toBeGreaterThanOrEqual(80);
    expect(record.note.length).toBeLessThanOrEqual(90);
  });

  it('respects number bounds, multipleOf and exclusive limits', () => {
    const schema = {
      type: 'object',
      required: ['a', 'b', 'c'],
      properties: {
        a: { type: 'number', exclusiveMinimum: 0, exclusiveMaximum: 1 },
        b: { type: 'integer', minimum: 10, maximum: 100, multipleOf: 5 },
        c: { type: 'number', minimum: 0, maximum: 10, multipleOf: 0.25 },
      },
    };
    for (const record of mockRecords(schema, { count: 60, seed: 4 }) as { a: number; b: number; c: number }[]) {
      expect(record.a).toBeGreaterThan(0);
      expect(record.a).toBeLessThan(1);
      expect(record.b % 5).toBe(0);
      expect(record.b).toBeGreaterThanOrEqual(10);
      expect((record.c * 4) % 1).toBe(0);
    }
  });

  it('follows $ref, allOf and oneOf', () => {
    const schema = {
      $defs: { point: { type: 'object', required: ['x'], properties: { x: { type: 'integer', minimum: 1, maximum: 3 } } } },
      type: 'object',
      required: ['p', 'q', 'kind'],
      properties: {
        p: { $ref: '#/$defs/point' },
        q: { allOf: [{ $ref: '#/$defs/point' }, { required: ['y'], properties: { y: { const: 'why' } } }] },
        kind: { oneOf: [{ const: 'a' }, { const: 'b' }] },
      },
    };
    for (const record of mockRecords(schema, { count: 20, seed: 9 }) as { p: { x: number }; q: { x: number; y: string }; kind: string }[]) {
      expect(record.p.x).toBeGreaterThanOrEqual(1);
      expect(record.q.y).toBe('why');
      expect(['a', 'b']).toContain(record.kind);
    }
  });

  it('stops a recursive schema through its optional properties', () => {
    const schema = { $defs: { node: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, child: { $ref: '#/$defs/node' } } } }, $ref: '#/$defs/node' };
    expect(() => mockRecords(schema, { count: 10, seed: 1 })).not.toThrow();
  });

  it('uses the items of a top-level array schema as the record', () => {
    const records = mockRecords({ type: 'array', items: { type: 'object', required: ['n'], properties: { n: { const: 1 } } } }, { count: 2, seed: 1 });
    expect(records).toEqual([{ n: 1 }, { n: 1 }]);
  });

  it('limits the count', () => {
    expect(mockRecords(true, { count: 5000, seed: 1 }).length).toBe(MOCK_MAX_COUNT);
    expect(mockRecords(true, { count: 0, seed: 1 }).length).toBe(1);
  });

  it('names the path when something is wrong', () => {
    expect(() => mockRecords({ type: 'object', required: ['a'], properties: { a: { type: 'string', pattern: '(?=x)' } } }, options)).toThrowError(/\$\.a: .*lookahead/i);
    expect(() => mockRecords({ type: 'object', required: ['a'], properties: { a: { $ref: 'https://x.test/s.json' } } }, options)).toThrowError(/\$\.a: only local references/);
    expect(() => mockRecords({ type: 'object', required: ['a'], properties: { a: { type: 'string', minLength: 9, maxLength: 3 } } }, options)).toThrowError(/minLength/);
    expect(() => mockRecords([], options)).toThrowError(/must be a JSON object/);
  });
});

describe('mockData', () => {
  it('returns indented JSON text', () => {
    const text = mockData(JSON.stringify(USERS), { count: 2, seed: 1 });
    expect(Array.isArray(JSON.parse(text))).toBeTrue();
    expect(text).toContain('\n  ');
  });

  it('reports a schema that is not JSON', () => {
    expect(() => mockData('{', options)).toThrowError(/not valid JSON/);
  });
});

describe('generateFromPattern', () => {
  const rng = (): Rng => new Rng(11);

  it('makes strings that match the pattern', () => {
    const patterns = ['^[A-Z]{2}\\d{4}$', '^(foo|bar)-[a-f0-9]{3,5}$', '^\\w+@\\w+\\.(com|org)$', '^[^0-9\\s]{4}$', '^\\d{3}(-\\d{2})?$', '^(?:ab)+c?$', '[a-z]+', '^\\x41\\u0042$', '^a.{2}b$'];
    const source = rng();
    for (const pattern of patterns) {
      for (let run = 0; run < 25; run++) {
        const text = generateFromPattern(pattern, source, 8);
        expect(new RegExp(pattern).test(text)).withContext(`${pattern} -> ${text}`).toBeTrue();
      }
    }
  });

  it('caps open-ended repeats', () => {
    const source = rng();
    for (let run = 0; run < 20; run++) {
      expect(generateFromPattern('^a+$', source, 5).length).toBeLessThanOrEqual(5);
    }
  });

  it('rejects what it cannot build', () => {
    expect(() => generateFromPattern('(a)\\1', rng(), 8)).toThrowError(/back reference/);
    expect(() => generateFromPattern('(?<=a)b', rng(), 8)).toThrowError(/lookahead or lookbehind/);
    expect(() => generateFromPattern('[a-', rng(), 8)).toThrowError(/Unclosed/);
    expect(() => generateFromPattern('a)', rng(), 8)).toThrowError(/Unbalanced/);
    expect(() => generateFromPattern('*a', rng(), 8)).toThrowError(/Nothing to repeat/);
  });
});
