export type StructuredTarget = 'openai-format' | 'openai-tool' | 'anthropic-tool' | 'gemini';

export interface StructuredTargetInfo {
  readonly id: StructuredTarget;
  readonly label: string;
  /** Short note on where the JSON goes in the request. */
  readonly where: string;
}

export const STRUCTURED_TARGETS: readonly StructuredTargetInfo[] = [
  { id: 'openai-format', label: 'OpenAI response format', where: 'Goes in "response_format" of a Chat Completions request.' },
  { id: 'openai-tool', label: 'OpenAI tool', where: 'Goes in the "tools" array of a Chat Completions request.' },
  { id: 'anthropic-tool', label: 'Anthropic tool', where: 'Goes in the "tools" array of a Messages request.' },
  { id: 'gemini', label: 'Gemini schema', where: 'Merge into the request body next to "contents".' },
];

export interface StructuredResult {
  readonly text: string;
  /** What was changed or cannot be used, in plain words. */
  readonly notes: readonly string[];
}

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && !Array.isArray(value);

/** OpenAI strict mode does not accept these keywords, so they are reported rather than changed. */
const STRICT_UNSUPPORTED = ['allOf', 'not', 'if', 'then', 'else', 'patternProperties', 'dependentRequired', 'dependentSchemas'];

/** Function and schema names allow letters, digits, underscores and hyphens, up to 64 characters. */
export function cleanName(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || 'result';
}

/** The JSON a model replied with, without a Markdown code fence or text around it. */
export function extractJson(reply: string): string {
  const text = reply.trim();
  const fence = /```(?:json)?\s*\n?([\s\S]*?)```/i.exec(text);
  if (fence) {
    return fence[1].trim();
  }
  if (text.startsWith('{') || text.startsWith('[')) {
    return text;
  }
  const start = text.search(/[{[]/);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  return start >= 0 && end > start ? text.slice(start, end + 1) : text;
}

function nullable(node: unknown): unknown {
  if (!isNode(node)) {
    return node;
  }
  const type = node['type'];
  if (typeof type === 'string' && !('$ref' in node) && !('anyOf' in node)) {
    const next: Node = { ...node, type: [type, 'null'] };
    if (Array.isArray(node['enum']) && !node['enum'].includes(null)) {
      next['enum'] = [...node['enum'], null];
    }
    return next;
  }
  if (Array.isArray(type)) {
    return type.includes('null') ? node : { ...node, type: [...type, 'null'] };
  }
  return { anyOf: [node, { type: 'null' }] };
}

const SUBSCHEMA_MAPS = ['properties', '$defs', 'definitions'];
const SUBSCHEMA_LISTS = ['anyOf', 'allOf', 'prefixItems'];

/** Rewrites a schema for OpenAI strict mode, in place, and records each change. */
function strictify(node: unknown, path: string, notes: string[]): void {
  if (!isNode(node)) {
    return;
  }
  const isObject = node['type'] === 'object' || isNode(node['properties']);
  if (isObject) {
    const properties = isNode(node['properties']) ? node['properties'] : {};
    node['properties'] = properties;
    const required = new Set(Array.isArray(node['required']) ? (node['required'] as string[]) : []);
    for (const key of Object.keys(properties)) {
      if (!required.has(key)) {
        properties[key] = nullable(properties[key]);
        notes.push(`${path}.${key} was optional. It is now required and may be null.`);
      }
    }
    node['required'] = Object.keys(properties);
    if (node['additionalProperties'] !== false) {
      if (node['additionalProperties'] !== undefined) {
        notes.push(`${path}: additionalProperties set to false, as strict mode needs.`);
      }
      node['additionalProperties'] = false;
    }
  }
  if (Array.isArray(node['oneOf'])) {
    node['anyOf'] = node['oneOf'];
    delete node['oneOf'];
    notes.push(`${path}: oneOf renamed to anyOf, which is what strict mode accepts.`);
  }
  for (const keyword of STRICT_UNSUPPORTED) {
    if (keyword in node) {
      notes.push(`${path}: "${keyword}" is not supported in strict mode. Remove it or loosen strict.`);
    }
  }
  for (const key of SUBSCHEMA_MAPS) {
    const map = node[key];
    if (isNode(map)) {
      for (const [name, child] of Object.entries(map)) {
        strictify(child, `${path}.${name}`, notes);
      }
    }
  }
  for (const key of SUBSCHEMA_LISTS) {
    const list = node[key];
    if (Array.isArray(list)) {
      list.forEach((child, index) => strictify(child, `${path}.${key}[${index}]`, notes));
    }
  }
  if (isNode(node['items'])) {
    strictify(node['items'], `${path}[]`, notes);
  }
}

/**
 * Wraps a JSON Schema in the request shape a provider expects. OpenAI targets are rewritten for strict mode:
 * every property is required, optional ones may be null, and extra properties are refused.
 */
export function buildStructured(schemaText: string, target: StructuredTarget, name: string, description: string): StructuredResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(schemaText);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : 'The schema is not valid JSON.', { cause: error });
  }
  if (!isNode(parsed)) {
    throw new Error('A schema is a JSON object.');
  }
  const schema = structuredClone(parsed);
  const notes: string[] = [];
  if ('$schema' in schema) {
    delete schema['$schema'];
    notes.push('Removed $schema. The request does not take it.');
  }
  const safeName = cleanName(name);
  if (safeName !== name.trim() && name.trim()) {
    notes.push(`Name changed to "${safeName}". Names use letters, digits, underscores and hyphens, up to 64 characters.`);
  }
  const about = description.trim() ? { description: description.trim() } : {};
  if (target !== 'gemini' && schema['type'] !== 'object') {
    throw new Error('The root must be an object schema ("type": "object"). Wrap the value in an object with one property.');
  }
  switch (target) {
    case 'openai-format':
    case 'openai-tool': {
      strictify(schema, '$', notes);
      const body =
        target === 'openai-format'
          ? { type: 'json_schema', json_schema: { name: safeName, ...about, strict: true, schema } }
          : { type: 'function', function: { name: safeName, ...about, strict: true, parameters: schema } };
      return { text: JSON.stringify(body, null, 2), notes };
    }
    case 'anthropic-tool':
      return { text: JSON.stringify({ name: safeName, ...about, input_schema: schema }, null, 2), notes };
    case 'gemini':
      return {
        text: JSON.stringify({ generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema } }, null, 2),
        notes,
      };
  }
}

/** A small schema the Example button fills in. One field is optional, so the OpenAI targets show a change. */
export const STRUCTURED_EXAMPLE = JSON.stringify(
  {
    type: 'object',
    properties: {
      title: { type: 'string', description: 'Short title of the ticket' },
      priority: { type: 'string', enum: ['low', 'medium', 'high'] },
      tags: { type: 'array', items: { type: 'string' } },
      assignee: { type: 'string' },
    },
    required: ['title', 'priority', 'tags'],
  },
  null,
  2
);
