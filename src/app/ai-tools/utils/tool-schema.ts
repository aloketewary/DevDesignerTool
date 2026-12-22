import { buildStructured, cleanName } from './structured-output';

export type ParamType = 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
/** An array holds one kind of item. Arrays of arrays are not offered. */
export type ItemType = Exclude<ParamType, 'array'>;

export const PARAM_TYPES: readonly ParamType[] = ['string', 'number', 'integer', 'boolean', 'array', 'object'];
export const ITEM_TYPES: readonly ItemType[] = ['string', 'number', 'integer', 'boolean', 'object'];

/** How many levels of objects the editor nests. A tool's own parameters are level 1. */
export const MAX_DEPTH = 3;

export interface Param {
  readonly id: number;
  readonly name: string;
  readonly type: ParamType;
  readonly description: string;
  readonly required: boolean;
  /** Allowed values for a string, number or integer, separated by commas. */
  readonly enumText: string;
  /** Value used when the caller leaves the parameter out. Empty means none. */
  readonly defaultText: string;
  /** What an array holds. */
  readonly itemType: ItemType;
  /** Properties of an object, or of the objects an array holds. */
  readonly children: readonly Param[];
}

export interface ToolDef {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly params: readonly Param[];
}

export type ToolTarget = 'mcp' | 'openai' | 'anthropic' | 'gemini';

export interface ToolTargetInfo {
  readonly id: ToolTarget;
  readonly label: string;
  /** Short note on where the JSON goes. */
  readonly where: string;
}

export const TOOL_TARGETS: readonly ToolTargetInfo[] = [
  { id: 'mcp', label: 'MCP', where: 'The result of the "tools/list" request from an MCP server. Servers built with an SDK usually declare tools in code, so copy the names, descriptions and "inputSchema" from here.' },
  { id: 'openai', label: 'OpenAI', where: 'Goes in the "tools" array of a Chat Completions request.' },
  { id: 'anthropic', label: 'Anthropic', where: 'Goes in the "tools" array of a Messages request.' },
  { id: 'gemini', label: 'Gemini', where: 'Goes in the "tools" array of a generateContent request.' },
];

let counter = 0;
const nextId = () => ++counter;

export function newParam(overrides: Partial<Param> = {}): Param {
  return { id: nextId(), name: '', type: 'string', description: '', required: false, enumText: '', defaultText: '', itemType: 'string', children: [], ...overrides };
}

export function newTool(overrides: Partial<ToolDef> = {}): ToolDef {
  return { id: nextId(), name: '', description: '', params: [], ...overrides };
}

/** The parameters with the one that has `id` changed. Looks inside objects too. */
export function updateParam(params: readonly Param[], id: number, patch: Partial<Param>): Param[] {
  return params.map(param => (param.id === id ? { ...param, ...patch } : { ...param, children: updateParam(param.children, id, patch) }));
}

export function removeParam(params: readonly Param[], id: number): Param[] {
  return params.filter(param => param.id !== id).map(param => ({ ...param, children: removeParam(param.children, id) }));
}

/** Adds `child` at the end of the parameters of the object `parentId`, or at the top level when `parentId` is null. */
export function appendParam(params: readonly Param[], parentId: number | null, child: Param): Param[] {
  if (parentId === null) {
    return [...params, child];
  }
  return params.map(param => (param.id === parentId ? { ...param, children: [...param.children, child] } : { ...param, children: appendParam(param.children, parentId, child) }));
}

/** True when the parameter has properties of its own: an object, or an array of objects. */
export function hasChildren(param: Pick<Param, 'type' | 'itemType'>): boolean {
  return param.type === 'object' || (param.type === 'array' && param.itemType === 'object');
}

/** True for the types that take a list of allowed values. */
export function takesEnum(type: ParamType): boolean {
  return type === 'string' || type === 'number' || type === 'integer';
}

export interface ToolExport {
  /** The JSON to paste, or an empty string when no tool has a name. */
  readonly text: string;
  /** What was changed or left out for this provider, in plain words. */
  readonly notes: readonly string[];
}

type Node = Record<string, unknown>;

interface Entry {
  readonly name: string;
  readonly description: string;
  readonly schema: Node;
  readonly hasParams: boolean;
}

/** Writes the tools in the request shape of `target`. With `strict`, OpenAI tools are rewritten for strict mode. */
export function exportTools(tools: readonly ToolDef[], target: ToolTarget, strict = false): ToolExport {
  const notes: string[] = [];
  const entries: Entry[] = [];
  tools.forEach((tool, index) => {
    if (!tool.name.trim()) {
      notes.push(`Tool ${index + 1} has no name and was left out.`);
      return;
    }
    const name = cleanName(tool.name);
    if (name !== tool.name.trim()) {
      notes.push(`Tool name "${tool.name.trim()}" changed to "${name}". Names use letters, digits, underscores and hyphens, up to 64 characters.`);
    }
    if (target === 'gemini' && !/^[A-Za-z_]/.test(name)) {
      notes.push(`${name}: Gemini names must start with a letter or an underscore.`);
    }
    const schema = objectSchema(tool.params, name, notes, target);
    entries.push({ name, description: tool.description.trim(), schema, hasParams: Object.keys(schema['properties'] as Node).length > 0 });
  });
  if (entries.length === 0) {
    return { text: '', notes };
  }
  return { text: JSON.stringify(wrap(entries, target, strict, notes), null, 2), notes };
}

function wrap(entries: readonly Entry[], target: ToolTarget, strict: boolean, notes: string[]): unknown {
  const about = (entry: Entry) => (entry.description ? { description: entry.description } : {});
  switch (target) {
    case 'mcp':
      return {
        tools: entries.map(entry => ({
          name: entry.name,
          ...about(entry),
          // An MCP tool without parameters still needs an object schema. This one accepts no properties.
          inputSchema: entry.hasParams ? entry.schema : { type: 'object', additionalProperties: false },
        })),
      };
    case 'openai':
      return entries.map(entry => {
        if (!strict) {
          return { type: 'function', function: { name: entry.name, ...about(entry), parameters: entry.schema } };
        }
        const built = buildStructured(JSON.stringify(entry.schema), 'openai-tool', entry.name, entry.description);
        notes.push(...built.notes.map(note => `${entry.name}: ${note}`));
        return JSON.parse(built.text);
      });
    case 'anthropic':
      return entries.map(entry => ({ name: entry.name, ...about(entry), input_schema: entry.schema }));
    case 'gemini':
      return [{ functionDeclarations: entries.map(entry => ({ name: entry.name, ...about(entry), ...(entry.hasParams ? { parameters: entry.schema } : {}) })) }];
  }
}

function objectSchema(params: readonly Param[], path: string, notes: string[], target: ToolTarget): Node {
  const properties: Node = {};
  const required: string[] = [];
  params.forEach((param, index) => {
    const name = param.name.trim();
    if (!name) {
      notes.push(`${path}: parameter ${index + 1} has no name and was left out.`);
      return;
    }
    if (name in properties) {
      notes.push(`${path}: "${name}" appears twice. The second one was left out.`);
      return;
    }
    properties[name] = propertySchema(param, `${path}.${name}`, notes, target);
    if (param.required) {
      required.push(name);
    }
  });
  return { type: 'object', properties, ...(required.length > 0 ? { required } : {}) };
}

function propertySchema(param: Param, path: string, notes: string[], target: ToolTarget): Node {
  const description = param.description.trim();
  const base: Node = { type: param.type, ...(description ? { description } : {}) };
  if (takesEnum(param.type)) {
    const values = parseEnum(param.enumText, param.type, path, notes);
    if (values.length > 0 && target === 'gemini' && param.type !== 'string') {
      notes.push(`${path}: Gemini accepts a list of allowed values only for strings, so the list was left out.`);
    } else if (values.length > 0) {
      base['enum'] = values;
    }
  }
  const fallback = parseDefault(param.defaultText, param.type, path, notes);
  if (fallback !== undefined) {
    base['default'] = fallback;
  }
  if (param.type === 'object') {
    const { properties, required } = objectSchema(param.children, path, notes, target);
    return { ...base, properties, ...(required ? { required } : {}) };
  }
  if (param.type === 'array') {
    base['items'] = param.itemType === 'object' ? objectSchema(param.children, `${path}[]`, notes, target) : { type: param.itemType };
  }
  return base;
}

function parseEnum(text: string, type: ParamType, path: string, notes: string[]): (string | number)[] {
  const values: (string | number)[] = [];
  for (const raw of text.split(/[,\n]/).map(part => part.trim()).filter(Boolean)) {
    const value: string | number = type === 'string' ? raw : Number(raw);
    if (typeof value === 'number' && (!Number.isFinite(value) || (type === 'integer' && !Number.isInteger(value)))) {
      notes.push(`${path}: "${raw}" is not ${type === 'integer' ? 'a whole number' : 'a number'}, so it was left out of the allowed values.`);
    } else if (!values.includes(value)) {
      values.push(value);
    }
  }
  return values;
}

function parseDefault(text: string, type: ParamType, path: string, notes: string[]): string | number | boolean | undefined {
  const value = text.trim();
  if (!value) {
    return undefined;
  }
  switch (type) {
    case 'string':
      return text;
    case 'number':
    case 'integer': {
      const number = Number(value);
      if (!Number.isFinite(number) || (type === 'integer' && !Number.isInteger(number))) {
        notes.push(`${path}: the default "${value}" is not ${type === 'integer' ? 'a whole number' : 'a number'}, so it was left out.`);
        return undefined;
      }
      return number;
    }
    case 'boolean':
      if (value === 'true' || value === 'false') {
        return value === 'true';
      }
      notes.push(`${path}: the default "${value}" is not true or false, so it was left out.`);
      return undefined;
    default:
      return undefined;
  }
}

/** Things to fix whatever the provider: gaps that make a tool hard for a model to use. */
export function checkTools(tools: readonly ToolDef[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const repeated = new Set<string>();
  tools.forEach((tool, index) => {
    const name = tool.name.trim() ? cleanName(tool.name) : '';
    if (!name) {
      problems.push(`Tool ${index + 1} has no name.`);
      return;
    }
    if (seen.has(name)) {
      repeated.add(name);
    }
    seen.add(name);
    if (!tool.description.trim()) {
      problems.push(`"${name}" has no description. A model chooses a tool by its description, so write one.`);
    }
  });
  for (const name of repeated) {
    problems.push(`More than one tool is named "${name}". Tool names must be unique.`);
  }
  const bare = tools.reduce((sum, tool) => sum + countBare(tool.params), 0);
  if (bare > 0) {
    problems.push(`${bare} ${bare === 1 ? 'parameter has' : 'parameters have'} no description. A short description helps the model fill in the value.`);
  }
  return problems;
}

function countBare(params: readonly Param[]): number {
  return params.reduce((sum, param) => sum + (param.name.trim() && !param.description.trim() ? 1 : 0) + countBare(param.children), 0);
}

/** Two tools for the Example button. The second has a nested object, an array and a list of allowed values. */
export function exampleTools(): ToolDef[] {
  return [
    newTool({
      name: 'get_weather',
      description: 'Get the current weather for a city.',
      params: [
        newParam({ name: 'city', description: 'City name, for example "Pune"', required: true }),
        newParam({ name: 'unit', description: 'Temperature unit', enumText: 'celsius, fahrenheit', defaultText: 'celsius' }),
      ],
    }),
    newTool({
      name: 'create_ticket',
      description: 'Open a support ticket and assign it to someone.',
      params: [
        newParam({ name: 'title', description: 'Short summary of the problem', required: true }),
        newParam({ name: 'priority', description: 'How urgent the ticket is', required: true, enumText: 'low, medium, high' }),
        newParam({ name: 'tags', description: 'Labels to attach', type: 'array', itemType: 'string' }),
        newParam({
          name: 'assignee',
          description: 'Who works on it',
          type: 'object',
          children: [
            newParam({ name: 'name', description: 'Full name', required: true }),
            newParam({ name: 'email', description: 'Work email address' }),
          ],
        }),
      ],
    }),
  ];
}
