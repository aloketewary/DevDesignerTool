import { checkBody, readSpec } from './openapi-check';

const OPENAPI_30 = `
openapi: 3.0.3
info: { title: Users, version: '1' }
paths:
  /users:
    post:
      summary: Create a user
      requestBody:
        $ref: '#/components/requestBodies/NewUser'
      responses:
        '201':
          description: Created
          content:
            application/json:
              schema: { $ref: '#/components/schemas/User' }
        '400':
          $ref: '#/components/responses/Problem'
        '204':
          description: No content
  /users/{id}:
    get:
      operationId: getUser
      responses:
        '200':
          description: OK
          content:
            application/vnd.api+json:
              schema: { $ref: '#/components/schemas/User' }
components:
  requestBodies:
    NewUser:
      content:
        application/json:
          schema: { $ref: '#/components/schemas/NewUser' }
        application/xml:
          schema: { type: string }
  responses:
    Problem:
      description: Bad request
      content:
        application/problem+json:
          schema: { $ref: '#/components/schemas/Problem' }
  schemas:
    NewUser:
      type: object
      required: [email, age]
      properties:
        email: { type: string, format: email }
        age: { type: integer, minimum: 18, exclusiveMinimum: true }
        nickname: { type: string, nullable: true }
        tags: { type: array, items: { type: string }, maxItems: 2 }
    User:
      allOf:
        - $ref: '#/components/schemas/NewUser'
        - type: object
          required: [id]
          properties:
            id: { type: string, format: uuid }
            created: { type: string, format: date-time }
    Problem:
      type: object
      required: [title]
      properties:
        title: { type: string }
`;

const SWAGGER_2 = JSON.stringify({
  swagger: '2.0',
  paths: {
    '/pets': {
      parameters: [],
      post: {
        parameters: [{ in: 'body', name: 'body', schema: { $ref: '#/definitions/Pet' } }],
        responses: { '200': { description: 'ok', schema: { $ref: '#/definitions/Pet' } }, '404': { description: 'none' } },
      },
    },
  },
  definitions: { Pet: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, weight: { type: 'integer', format: 'int32', 'x-nullable': true } } } },
});

const OPENAPI_31 = JSON.stringify({
  openapi: '3.1.0',
  paths: { '/a': { put: { requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { n: { type: ['integer', 'null'] }, m: { type: 'number', exclusiveMinimum: 0 } } } } } }, responses: {} } } },
});

const WITH_EXAMPLES = `
openapi: 3.0.0
paths:
  /a:
    post:
      requestBody:
        content:
          application/json:
            schema: { $ref: '#/components/schemas/A' }
            examples:
              good: { summary: Fine, value: { n: 1 } }
              bad: { value: { n: x } }
              remote: { externalValue: 'https://example.com/a.json' }
      responses:
        '200':
          description: ok
          content:
            application/json:
              schema: { $ref: '#/components/schemas/A' }
              example: { n: 2 }
        '201':
          description: ok
          content:
            application/json:
              schema: { $ref: '#/components/schemas/A' }
        '202':
          description: ok
          content:
            application/json:
              schema: { type: object }
components:
  schemas:
    A:
      type: object
      properties: { n: { type: integer } }
      example: { n: 9 }
`;
const NEW_USER = (extra: object = {}): string => JSON.stringify({ email: 'ada@example.com', age: 36, ...extra });

describe('readSpec', () => {
  it('lists operations with the JSON bodies they define', () => {
    const spec = readSpec(OPENAPI_30);
    expect(spec.flavour).toBe('openapi30');
    expect(spec.operations.map(operation => operation.key)).toEqual(['POST /users', 'GET /users/{id}']);
    expect(spec.operations[0].summary).toBe('Create a user');
    expect(spec.operations[1].summary).toBe('getUser');
    expect(spec.operations[0].targets.map(target => target.id)).toEqual(['request', 'response:201', 'response:400']);
    expect(spec.operations[0].targets[0].mediaType).toBe('application/json');
    expect(spec.operations[0].targets[2].mediaType).toBe('application/problem+json');
    expect(spec.operations[1].targets[0].mediaType).toBe('application/vnd.api+json');
  });

  it('reads JSON as well as YAML, and Swagger 2.0', () => {
    const spec = readSpec(SWAGGER_2);
    expect(spec.flavour).toBe('swagger2');
    expect(spec.operations[0].targets.map(target => target.id)).toEqual(['request', 'response:200']);
  });

  it('explains what is wrong with a document', () => {
    expect(() => readSpec('{')).toThrowError(/not valid JSON/);
    expect(() => readSpec('a: [1')).toThrowError(/not valid YAML/);
    expect(() => readSpec('- 1')).toThrowError(/must be an object/);
    expect(() => readSpec('{"info": {}}')).toThrowError(/Not an OpenAPI/);
    expect(() => readSpec('openapi: 3.0.0')).toThrowError(/no "paths"/);
  });
});

describe('examples', () => {
  it('collects the examples map, skipping ones that only link to a URL', () => {
    const [request] = readSpec(WITH_EXAMPLES).operations[0].targets;
    expect(request.examples.map(example => example.name)).toEqual(['good', 'bad']);
    expect(request.examples[0]).toEqual({ name: 'good', summary: 'Fine', value: { n: 1 } });
  });

  it('uses a media example, then the schema example, and none when there is neither', () => {
    const targets = readSpec(WITH_EXAMPLES).operations[0].targets;
    expect(targets.find(target => target.id === 'response:200')!.examples).toEqual([{ name: 'example', summary: '', value: { n: 2 } }]);
    expect(targets.find(target => target.id === 'response:201')!.examples).toEqual([{ name: 'example', summary: '', value: { n: 9 } }]);
    expect(targets.find(target => target.id === 'response:202')!.examples).toEqual([]);
  });

  it('reads Swagger 2.0 response examples and schema examples', () => {
    const spec = readSpec(JSON.stringify({
      swagger: '2.0',
      paths: { '/p': { get: { responses: { '200': { description: 'ok', schema: { type: 'object' }, examples: { 'application/json': { a: 1 } } } }, post: undefined } } },
    }));
    expect(spec.operations[0].targets[0].examples).toEqual([{ name: 'example', summary: '', value: { a: 1 } }]);
    const fromSchema = readSpec(JSON.stringify({ swagger: '2.0', paths: { '/p': { post: { parameters: [{ in: 'body', name: 'b', schema: { $ref: '#/definitions/D' } }], responses: {} } } }, definitions: { D: { type: 'object', example: { z: 1 } } } }));
    expect(fromSchema.operations[0].targets[0].examples[0].value).toEqual({ z: 1 });
  });
});

describe('checkBody', () => {
  const spec = readSpec(OPENAPI_30);

  it('accepts a request that fits, including a null for a nullable field', async () => {
    expect((await checkBody(spec, 'POST /users', 'request', NEW_USER({ nickname: null }))).kind).toBe('valid');
  });

  it('lists each problem with its path', async () => {
    const result = await checkBody(spec, 'POST /users', 'request', JSON.stringify({ email: 'nope', age: 18, tags: ['a', 'b', 'c'], extra: 1 }));
    expect(result.kind).toBe('invalid');
    if (result.kind === 'invalid') {
      const text = result.issues.map(issue => `${issue.path} ${issue.message}`).join('\n');
      expect(text).toContain('$.email must match format "email"');
      expect(text).toContain('$.age must be > 18');
      expect(text).toContain('$.tags must NOT have more than 2 items');
      expect(result.mediaType).toBe('application/json');
    }
  });

  it('reports a missing required property', async () => {
    const result = await checkBody(spec, 'POST /users', 'request', JSON.stringify({ age: 30 }));
    expect(result.kind === 'invalid' && result.issues[0].message).toContain("required property 'email'");
  });

  it('checks a response through $ref and allOf, with uuid and date-time formats', async () => {
    const bad = await checkBody(spec, 'POST /users', 'response:201', NEW_USER({ id: 'x', created: 'yesterday' }));
    expect(bad.kind === 'invalid' && bad.issues.map(issue => issue.path)).toEqual(['$.id', '$.created']);
    const good = await checkBody(spec, 'POST /users', 'response:201', NEW_USER({ id: '3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b11', created: '2026-01-02T03:04:05Z' }));
    expect(good.kind).toBe('valid');
  });

  it('checks a response reached through a components $ref', async () => {
    expect((await checkBody(spec, 'POST /users', 'response:400', '{"title": 5}')).kind).toBe('invalid');
    expect((await checkBody(spec, 'POST /users', 'response:400', '{"title": "Bad"}')).kind).toBe('valid');
  });

  it('separates a body that is not JSON from a target the spec lacks', async () => {
    expect(await checkBody(spec, 'POST /users', 'request', '{')).toEqual(jasmine.objectContaining({ kind: 'error', side: 'data' }));
    expect(await checkBody(spec, 'POST /users', 'response:204', '{}')).toEqual(jasmine.objectContaining({ kind: 'error', side: 'spec' }));
  });

  it('checks Swagger 2.0 bodies and x-nullable', async () => {
    const swagger = readSpec(SWAGGER_2);
    expect((await checkBody(swagger, 'POST /pets', 'request', '{"name": "Rex", "weight": null}')).kind).toBe('valid');
    const bad = await checkBody(swagger, 'POST /pets', 'response:200', '{"weight": 3000000000}');
    expect(bad.kind === 'invalid' && bad.issues.map(issue => issue.keyword)).toEqual(jasmine.arrayContaining(['required', 'format']));
  });

  it('checks OpenAPI 3.1 with type arrays and numeric exclusive limits', async () => {
    const modern = readSpec(OPENAPI_31);
    expect((await checkBody(modern, 'PUT /a', 'request', '{"n": null, "m": 0.5}')).kind).toBe('valid');
    expect((await checkBody(modern, 'PUT /a', 'request', '{"n": "x", "m": 0}')).kind).toBe('invalid');
  });

  it('reports an unresolved $ref as a problem with the spec', async () => {
    const broken = readSpec('{"openapi":"3.0.0","paths":{"/a":{"get":{"responses":{"200":{"content":{"application/json":{"schema":{"$ref":"#/components/schemas/Missing"}}}}}}}}}');
    expect(await checkBody(broken, 'GET /a', 'response:200', '{}')).toEqual(jasmine.objectContaining({ kind: 'error', side: 'spec' }));
  });
});
