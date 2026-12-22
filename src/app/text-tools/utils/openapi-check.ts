import { load } from 'js-yaml';
import { describeIssue, RawIssue, SchemaIssue, toPath } from './json-schema';
import { firstLine } from './yaml';

type Flavour = 'swagger2' | 'openapi30' | 'openapi31';
type Doc = Record<string, unknown>;

/** A sample body the spec carries, from `examples`, `example` or a schema's own example. */
export interface OpenApiExample {
  /** The key under `examples`, or `example`. */
  readonly name: string;
  readonly summary: string;
  readonly value: unknown;
}

/** One body an operation defines: its request body, or the body of one response status. */
export interface OpenApiTarget {
  /** `request`, or `response:` and the status such as `response:200`. */
  readonly id: string;
  readonly kind: 'request' | 'response';
  /** The response status, such as `200`, `4XX` or `default`. Empty for the request. */
  readonly status: string;
  readonly mediaType: string;
  /** The schema as written in the spec, with its `$ref`s still in place. */
  readonly schema: unknown;
  readonly examples: readonly OpenApiExample[];
}

export interface OpenApiOperation {
  /** Method and path, such as `GET /users/{id}`. */
  readonly key: string;
  readonly summary: string;
  readonly targets: readonly OpenApiTarget[];
}

export interface OpenApiSpec {
  readonly doc: Doc;
  readonly flavour: Flavour;
  /** The `openapi` or `swagger` version string. */
  readonly version: string;
  readonly operations: readonly OpenApiOperation[];
}

export type OpenApiResult =
  | { readonly kind: 'valid'; readonly mediaType: string }
  | { readonly kind: 'invalid'; readonly mediaType: string; readonly issues: readonly SchemaIssue[] }
  | { readonly kind: 'error'; readonly side: 'spec' | 'data'; readonly message: string };

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;
const JSON_TYPE = /^(application|text)\/([\w.-]+\+)?json\s*(;.*)?$/i;
/** Schema keywords whose value is example data, not a schema, so it is copied as it is. */
const DATA_KEYWORDS = new Set(['example', 'examples', 'default', 'enum', 'const']);
const MAX_REF_HOPS = 20;

const isObject = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);

function pointer(doc: Doc, ref: string): unknown {
  let node: unknown = doc;
  for (const part of ref.slice(2).split('/').filter(Boolean)) {
    const name = decodeURIComponent(part).replace(/~1/g, '/').replace(/~0/g, '~');
    node = isObject(node) || Array.isArray(node) ? (node as Record<string, unknown>)[name] : undefined;
  }
  return node;
}

/** Follows local `$ref`s on a request body, response or parameter until a real object is reached. */
function follow(doc: Doc, node: unknown): unknown {
  let current = node;
  for (let hop = 0; hop < MAX_REF_HOPS && isObject(current) && typeof current['$ref'] === 'string'; hop++) {
    const ref = current['$ref'];
    if (!ref.startsWith('#/')) {
      return undefined;
    }
    current = pointer(doc, ref);
  }
  return current;
}

/** The JSON body of a `content` map: application/json first, then other JSON types, then `*\/*`. */
function pickJson(content: unknown): { mediaType: string; schema: unknown; media: Doc } | null {
  if (!isObject(content)) {
    return null;
  }
  const rank = (type: string): number => (/^application\/json\s*(;.*)?$/i.test(type) ? 0 : JSON_TYPE.test(type) ? 1 : type === '*/*' ? 2 : -1);
  const found = Object.entries(content)
    .filter(([type, media]) => rank(type) >= 0 && isObject(media) && media['schema'] !== undefined)
    .sort(([a], [b]) => rank(a) - rank(b))[0];
  return found ? { mediaType: found[0], schema: (found[1] as Doc)['schema'], media: found[1] as Doc } : null;
}

/**
 * The sample bodies for one body target. A media object's `examples` map wins, then its `example`. Without
 * those, the schema's own `example`, `x-example` or `examples` list is used. Examples that only point at a
 * URL (`externalValue`) are skipped, because nothing is fetched.
 */
function examplesOf(doc: Doc, media: Doc | null, schema: unknown, extra: readonly OpenApiExample[] = []): OpenApiExample[] {
  const found: OpenApiExample[] = [];
  if (media && isObject(media['examples'])) {
    for (const [name, raw] of Object.entries(media['examples'])) {
      const example = follow(doc, raw);
      if (isObject(example) && 'value' in example) {
        found.push({ name, summary: typeof example['summary'] === 'string' ? example['summary'] : '', value: example['value'] });
      }
    }
  }
  if (media && 'example' in media) {
    found.push({ name: 'example', summary: '', value: media['example'] });
  }
  found.push(...extra);
  if (found.length) {
    return found;
  }
  const node = follow(doc, schema);
  if (!isObject(node)) {
    return [];
  }
  if ('example' in node) {
    return [{ name: 'example', summary: '', value: node['example'] }];
  }
  if ('x-example' in node) {
    return [{ name: 'example', summary: '', value: node['x-example'] }];
  }
  return Array.isArray(node['examples']) ? node['examples'].map((value, index) => ({ name: `example ${index + 1}`, summary: '', value })) : [];
}

function targetsOf(doc: Doc, flavour: Flavour, item: Doc, operation: Doc): OpenApiTarget[] {
  const targets: OpenApiTarget[] = [];
  if (flavour === 'swagger2') {
    const parameters = [...(Array.isArray(item['parameters']) ? item['parameters'] : []), ...(Array.isArray(operation['parameters']) ? operation['parameters'] : [])];
    const body = parameters.map(parameter => follow(doc, parameter)).filter((parameter): parameter is Doc => isObject(parameter) && parameter['in'] === 'body' && parameter['schema'] !== undefined).pop();
    if (body) {
      targets.push({ id: 'request', kind: 'request', status: '', mediaType: 'application/json', schema: body['schema'], examples: examplesOf(doc, null, body['schema']) });
    }
  } else {
    const body = follow(doc, operation['requestBody']);
    const picked = isObject(body) ? pickJson(body['content']) : null;
    if (picked) {
      targets.push({ id: 'request', kind: 'request', status: '', mediaType: picked.mediaType, schema: picked.schema, examples: examplesOf(doc, picked.media, picked.schema) });
    }
  }
  if (isObject(operation['responses'])) {
    for (const [status, raw] of Object.entries(operation['responses'])) {
      const response = follow(doc, raw);
      if (!isObject(response)) {
        continue;
      }
      let picked: { mediaType: string; schema: unknown; examples: OpenApiExample[] } | null = null;
      if (flavour === 'swagger2') {
        if (response['schema'] !== undefined) {
          const keyed = isObject(response['examples']) ? Object.entries(response['examples']).find(([type]) => JSON_TYPE.test(type)) : undefined;
          const extra = keyed ? [{ name: 'example', summary: '', value: keyed[1] }] : [];
          picked = { mediaType: 'application/json', schema: response['schema'], examples: examplesOf(doc, null, response['schema'], extra) };
        }
      } else {
        const json = pickJson(response['content']);
        picked = json && { mediaType: json.mediaType, schema: json.schema, examples: examplesOf(doc, json.media, json.schema) };
      }
      if (picked) {
        targets.push({ id: `response:${status}`, kind: 'response', status, ...picked });
      }
    }
  }
  return targets;
}

/**
 * Reads an OpenAPI 3.0, 3.1 or Swagger 2.0 document written as JSON or YAML and lists the operations with the
 * JSON bodies each defines. Throws a readable message when the text is not such a document.
 */
export function readSpec(text: string): OpenApiSpec {
  const trimmed = text.trim();
  let doc: unknown;
  try {
    doc = trimmed.startsWith('{') ? JSON.parse(trimmed) : load(trimmed);
  } catch (error) {
    throw new Error(trimmed.startsWith('{') ? `The spec is not valid JSON: ${firstLine(error, 'parse error')}` : `The spec is not valid YAML: ${firstLine(error, 'parse error')}`, { cause: error });
  }
  if (!isObject(doc)) {
    throw new Error('The spec must be an object with an "openapi" or "swagger" field.');
  }
  const openapi = typeof doc['openapi'] === 'string' ? doc['openapi'] : '';
  const swagger = typeof doc['swagger'] === 'string' ? doc['swagger'] : '';
  const flavour: Flavour | null = swagger.startsWith('2') ? 'swagger2' : openapi.startsWith('3.0') ? 'openapi30' : openapi.startsWith('3.') ? 'openapi31' : null;
  if (!flavour) {
    throw new Error('Not an OpenAPI 3.x or Swagger 2.0 document. It needs an "openapi: 3.x" or "swagger: 2.0" field.');
  }
  if (!isObject(doc['paths'])) {
    throw new Error('The spec has no "paths".');
  }
  const operations: OpenApiOperation[] = [];
  for (const [path, item] of Object.entries(doc['paths'])) {
    if (!isObject(item)) {
      continue;
    }
    for (const method of METHODS) {
      const operation = item[method];
      if (isObject(operation)) {
        const summary = typeof operation['summary'] === 'string' ? operation['summary'] : typeof operation['operationId'] === 'string' ? operation['operationId'] : '';
        operations.push({ key: `${method.toUpperCase()} ${path}`, summary, targets: targetsOf(doc, flavour, item, operation) });
      }
    }
  }
  return { doc, flavour, version: swagger || openapi, operations };
}

/**
 * Turns an OpenAPI 3.0 or Swagger 2 schema into plain draft-07 form. Boolean `exclusiveMinimum` and
 * `exclusiveMaximum` become numbers, `x-nullable` becomes `nullable` and `type: file` is dropped.
 * `nullable` itself is understood by the checker.
 */
function normalise(node: unknown, flavour: Flavour): unknown {
  if (Array.isArray(node)) {
    return node.map(item => normalise(item, flavour));
  }
  if (!isObject(node)) {
    return node;
  }
  const out: Doc = {};
  for (const [key, value] of Object.entries(node)) {
    out[key] = DATA_KEYWORDS.has(key) ? value : normalise(value, flavour);
  }
  if (flavour !== 'openapi31') {
    for (const [flag, bound] of [['exclusiveMinimum', 'minimum'], ['exclusiveMaximum', 'maximum']] as const) {
      if (out[flag] === true && typeof out[bound] === 'number') {
        out[flag] = out[bound];
        delete out[bound];
      } else if (out[flag] === false) {
        delete out[flag];
      }
    }
    if (out['x-nullable'] === true) {
      out['nullable'] = true;
    }
    if (out['type'] === 'file') {
      delete out['type'];
    }
  }
  return out;
}

const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/;
const HOSTNAME = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;
const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

type FormatDefinition = RegExp | ((value: string) => boolean) | { readonly type: 'number'; readonly validate: (value: number) => boolean };

const FORMATS: Readonly<Record<string, FormatDefinition>> = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  date: value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value),
  'date-time': value => DATE_TIME.test(value) && !Number.isNaN(Date.parse(value.replace(' ', 'T'))),
  time: /^\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?$/,
  uri: /^[a-z][a-z0-9+.-]*:[^\s]+$/i,
  hostname: HOSTNAME,
  ipv4: IPV4,
  ipv6: value => value.includes(':') && /^[0-9a-f:.]+$/i.test(value),
  byte: BASE64,
  int32: { type: 'number', validate: value => Number.isInteger(value) && value >= -(2 ** 31) && value <= 2 ** 31 - 1 },
  int64: { type: 'number', validate: value => Number.isInteger(value) },
  float: { type: 'number', validate: () => true },
  double: { type: 'number', validate: () => true },
  binary: () => true,
  password: () => true,
};

type Validator = ((value: unknown) => boolean) & { errors?: RawIssue[] | null };
interface Checker {
  compile(schema: object): Validator;
  addFormat(name: string, format: FormatDefinition): unknown;
}
interface Prepared {
  readonly checker: Checker;
  readonly validators: Map<string, Validator>;
  /** Component and definition schemas, so `#/components/schemas/X` and `#/definitions/X` resolve. */
  readonly shared: Doc;
}

const prepared = new WeakMap<OpenApiSpec, Promise<Prepared>>();

async function prepare(spec: OpenApiSpec): Promise<Prepared> {
  const options = { allErrors: true, strict: false, logger: false as const, validateFormats: true };
  let checker: Checker;
  if (spec.flavour === 'openapi31') {
    const { default: Ajv2020 } = await import('ajv/dist/2020');
    checker = new Ajv2020(options) as unknown as Checker;
  } else {
    const { default: Ajv } = await import('ajv');
    checker = new Ajv(options) as unknown as Checker;
  }
  for (const [name, format] of Object.entries(FORMATS)) {
    checker.addFormat(name, format);
  }
  const shared: Doc = {};
  for (const key of ['components', 'definitions']) {
    if (spec.doc[key] !== undefined) {
      shared[key] = normalise(spec.doc[key], spec.flavour);
    }
  }
  return { checker, validators: new Map(), shared };
}

/**
 * Checks a JSON body against the schema an operation defines for its request or for one response status. Formats
 * such as email, uuid, date-time and int32 are checked. Parameters, headers and security are not.
 */
export async function checkBody(spec: OpenApiSpec, operationKey: string, targetId: string, bodyText: string): Promise<OpenApiResult> {
  const target = spec.operations.find(operation => operation.key === operationKey)?.targets.find(item => item.id === targetId);
  if (!target) {
    return { kind: 'error', side: 'spec', message: 'This operation defines no JSON body to check against.' };
  }
  let data: unknown;
  try {
    data = JSON.parse(bodyText);
  } catch (error) {
    return { kind: 'error', side: 'data', message: error instanceof Error ? error.message : 'Invalid JSON.' };
  }
  try {
    let entry = prepared.get(spec);
    if (!entry) {
      entry = prepare(spec);
      prepared.set(spec, entry);
    }
    const { checker, validators, shared } = await entry;
    const cacheKey = `${operationKey}|${targetId}`;
    let validate = validators.get(cacheKey);
    if (!validate) {
      const schema = normalise(target.schema, spec.flavour);
      validate = checker.compile({ ...(isObject(schema) ? schema : {}), ...shared });
      validators.set(cacheKey, validate);
    }
    if (validate(data)) {
      return { kind: 'valid', mediaType: target.mediaType };
    }
    const issues = (validate.errors ?? []).map(issue => ({ path: toPath(issue.instancePath), message: describeIssue(issue), keyword: issue.keyword }));
    return { kind: 'invalid', mediaType: target.mediaType, issues };
  } catch (error) {
    return { kind: 'error', side: 'spec', message: error instanceof Error ? error.message : 'The schema could not be used.' };
  }
}
