import { toPath, validateAgainstSchema } from './json-schema';

const schema = JSON.stringify({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  properties: {
    id: { type: 'integer' },
    name: { type: 'string', minLength: 2 },
    role: { enum: ['admin', 'dev'] },
    tags: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'name'],
  additionalProperties: false,
});

describe('toPath', () => {
  it('writes a JSON pointer as a path', () => {
    expect(toPath('')).toBe('$');
    expect(toPath('/items/0/name')).toBe('$.items[0].name');
    expect(toPath('/a~1b/c~0d')).toBe('$["a/b"]["c~d"]');
  });
});

describe('validateAgainstSchema', () => {
  it('accepts data that matches', async () => {
    expect(await validateAgainstSchema(schema, '{"id":1,"name":"Ada","tags":["x"]}')).toEqual({ kind: 'valid' });
  });

  it('lists every problem with its path', async () => {
    const result = await validateAgainstSchema(schema, '{"id":"1","tags":[5],"role":"x","extra":true}');
    expect(result.kind).toBe('invalid');
    const issues = result.kind === 'invalid' ? result.issues.map(issue => `${issue.path} ${issue.message}`) : [];
    expect(issues).toContain('$.id must be integer');
    expect(issues).toContain("$ must have required property 'name'");
    expect(issues).toContain('$.tags[0] must be string');
    expect(issues.some(text => text.startsWith('$.role must be equal to one of the allowed values: ["admin","dev"]'))).toBeTrue();
    expect(issues).toContain('$ must NOT have additional properties: "extra"');
  });

  it('reads draft-07 schemas', async () => {
    const draft07 = JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', type: 'object', required: ['a'] });
    expect(await validateAgainstSchema(draft07, '{"a":1}')).toEqual({ kind: 'valid' });
    expect((await validateAgainstSchema(draft07, '{}')).kind).toBe('invalid');
  });

  it('accepts a schema that names another dialect URI', async () => {
    const other = JSON.stringify({ $schema: 'https://example.com/custom', type: 'string' });
    expect(await validateAgainstSchema(other, '"x"')).toEqual({ kind: 'valid' });
  });

  it('ignores formats instead of failing on them', async () => {
    const formatted = JSON.stringify({ type: 'string', format: 'email' });
    expect(await validateAgainstSchema(formatted, '"not an email"')).toEqual({ kind: 'valid' });
  });

  it('says which side is invalid JSON', async () => {
    expect(await validateAgainstSchema('{bad', '{}')).toEqual(jasmine.objectContaining({ kind: 'error', side: 'schema' }));
    expect(await validateAgainstSchema('{}', '{bad')).toEqual(jasmine.objectContaining({ kind: 'error', side: 'data' }));
  });

  it('reports a schema the checker cannot use', async () => {
    const result = await validateAgainstSchema('{"type":"nope"}', '1');
    expect(result.kind).toBe('error');
    expect(result.kind === 'error' && result.side).toBe('schema');
  });
});
