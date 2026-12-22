import { buildStructured, cleanName, extractJson, STRUCTURED_EXAMPLE } from './structured-output';

const parse = (text: string) => JSON.parse(text);

describe('structured output', () => {
  it('makes an OpenAI response format that is strict', () => {
    const { text, notes } = buildStructured(STRUCTURED_EXAMPLE, 'openai-format', 'ticket', 'A support ticket');
    const body = parse(text);
    expect(body.type).toBe('json_schema');
    expect(body.json_schema.name).toBe('ticket');
    expect(body.json_schema.strict).toBeTrue();
    const schema = body.json_schema.schema;
    expect(schema.additionalProperties).toBeFalse();
    expect(schema.required).toEqual(['title', 'priority', 'tags', 'assignee']);
    expect(schema.properties.assignee.type).toEqual(['string', 'null']);
    expect(notes.some(note => note.includes('$.assignee'))).toBeTrue();
  });

  it('makes an OpenAI tool with the schema as parameters', () => {
    const body = parse(buildStructured(STRUCTURED_EXAMPLE, 'openai-tool', 'create_ticket', '').text);
    expect(body.type).toBe('function');
    expect(body.function.name).toBe('create_ticket');
    expect(body.function.description).toBeUndefined();
    expect(body.function.parameters.type).toBe('object');
  });

  it('makes an Anthropic tool and leaves the schema as written', () => {
    const body = parse(buildStructured(STRUCTURED_EXAMPLE, 'anthropic-tool', 'ticket', 'x').text);
    expect(body.input_schema.required).toEqual(['title', 'priority', 'tags']);
    expect(body.input_schema.additionalProperties).toBeUndefined();
    expect(body.description).toBe('x');
  });

  it('wraps a Gemini schema in generationConfig and allows a non-object root', () => {
    const body = parse(buildStructured('{"type":"array","items":{"type":"string"}}', 'gemini', 'x', '').text);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.responseJsonSchema.type).toBe('array');
  });

  it('rejects a root that is not an object for the other targets', () => {
    expect(() => buildStructured('{"type":"array"}', 'openai-format', 'x', '')).toThrowError(/root must be an object/);
    expect(() => buildStructured('{"type":"string"}', 'anthropic-tool', 'x', '')).toThrowError(/root must be an object/);
  });

  it('rejects text that is not JSON or not an object', () => {
    expect(() => buildStructured('{', 'gemini', 'x', '')).toThrow();
    expect(() => buildStructured('[1]', 'gemini', 'x', '')).toThrowError('A schema is a JSON object.');
  });

  it('strips $schema and says so', () => {
    const { text, notes } = buildStructured('{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{}}', 'anthropic-tool', 'x', '');
    expect(parse(text).input_schema.$schema).toBeUndefined();
    expect(notes[0]).toContain('$schema');
  });

  it('applies strict mode to nested objects, arrays and definitions', () => {
    const schema = {
      type: 'object',
      properties: {
        owner: { type: 'object', properties: { name: { type: 'string' } } },
        items: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] } },
        kind: { oneOf: [{ type: 'string' }, { type: 'number' }] },
      },
      required: ['owner', 'items', 'kind'],
    };
    const out = parse(buildStructured(JSON.stringify(schema), 'openai-format', 'x', '').text).json_schema.schema;
    expect(out.properties.owner.additionalProperties).toBeFalse();
    expect(out.properties.owner.required).toEqual(['name']);
    expect(out.properties.items.items.additionalProperties).toBeFalse();
    expect(out.properties.kind.anyOf.length).toBe(2);
    expect(out.properties.kind.oneOf).toBeUndefined();
  });

  it('wraps an optional $ref in anyOf with null and extends an optional enum', () => {
    const schema = {
      type: 'object',
      properties: { a: { $ref: '#/$defs/a' }, b: { type: 'string', enum: ['x'] } },
      $defs: { a: { type: 'object', properties: { n: { type: 'number' } }, required: ['n'] } },
    };
    const out = parse(buildStructured(JSON.stringify(schema), 'openai-tool', 'x', '').text).function.parameters;
    expect(out.properties.a.anyOf[1]).toEqual({ type: 'null' });
    expect(out.properties.b.enum).toEqual(['x', null]);
    expect(out.$defs.a.additionalProperties).toBeFalse();
  });

  it('reports keywords that strict mode does not support', () => {
    const { notes } = buildStructured('{"type":"object","properties":{},"allOf":[{}]}', 'openai-format', 'x', '');
    expect(notes.some(note => note.includes('"allOf"'))).toBeTrue();
  });

  it('cleans names', () => {
    expect(cleanName('my tool!')).toBe('my_tool_');
    expect(cleanName('  ')).toBe('result');
    expect(cleanName('a'.repeat(80)).length).toBe(64);
    expect(buildStructured(STRUCTURED_EXAMPLE, 'gemini', 'my tool', '').notes.length).toBe(1);
  });

  it('pulls JSON out of a fenced or chatty reply', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(extractJson('Sure! Here it is: {"a":1} Hope that helps.')).toBe('{"a":1}');
    expect(extractJson('{"a":1}')).toBe('{"a":1}');
    expect(extractJson('no json')).toBe('no json');
  });
});
