/** `none` means no value was seen, for example the items of an empty array. `null` is a JSON null. */
export type ScalarKind = 'string' | 'integer' | 'number' | 'boolean' | 'null' | 'none' | 'unknown';

export interface ScalarShape {
  readonly kind: ScalarKind;
  readonly nullable: boolean;
}

export interface ArrayShape {
  readonly kind: 'array';
  readonly nullable: boolean;
  readonly item: Shape;
}

export interface ObjectShape {
  readonly kind: 'object';
  readonly nullable: boolean;
  readonly fields: readonly Field[];
  /** Type name, assigned once the shape tree is complete. */
  name: string;
}

export type Shape = ScalarShape | ArrayShape | ObjectShape;

export interface Field {
  readonly key: string;
  readonly shape: Shape;
  /** True when some object in the sample lacks the key. */
  readonly optional: boolean;
}

export const isScalar = (shape: Shape): shape is ScalarShape => shape.kind !== 'array' && shape.kind !== 'object';

// ---------------------------------------------------------------------------------------------------------
// Inference
// ---------------------------------------------------------------------------------------------------------

export function inferShape(value: unknown): Shape {
  if (value === null) {
    return { kind: 'null', nullable: true };
  }
  switch (typeof value) {
    case 'string':
      return { kind: 'string', nullable: false };
    case 'boolean':
      return { kind: 'boolean', nullable: false };
    case 'number':
      return { kind: Number.isInteger(value) ? 'integer' : 'number', nullable: false };
  }
  if (Array.isArray(value)) {
    return { kind: 'array', nullable: false, item: value.map(inferShape).reduce(merge, { kind: 'none', nullable: false }) };
  }
  if (typeof value === 'object') {
    const fields = Object.entries(value as Record<string, unknown>).map(([key, child]) => ({
      key,
      shape: inferShape(child),
      optional: false,
    }));
    return { kind: 'object', nullable: false, fields, name: '' };
  }
  return { kind: 'unknown', nullable: false };
}

function mergeFields(left: readonly Field[], right: readonly Field[]): Field[] {
  const merged = left.map(field => {
    const other = right.find(candidate => candidate.key === field.key);
    return other
      ? { key: field.key, shape: merge(field.shape, other.shape), optional: field.optional || other.optional }
      : { ...field, optional: true };
  });
  for (const field of right) {
    if (!left.some(candidate => candidate.key === field.key)) {
      merged.push({ ...field, optional: true });
    }
  }
  return merged;
}

/** Combines two samples of the same slot into one shape. Different kinds fall back to `unknown`. */
function merge(a: Shape, b: Shape): Shape {
  if (a.kind === 'none') {
    return b;
  }
  if (b.kind === 'none') {
    return a;
  }
  if (a.kind === 'null') {
    return { ...b, nullable: true };
  }
  if (b.kind === 'null') {
    return { ...a, nullable: true };
  }
  const nullable = a.nullable || b.nullable;
  if (a.kind === 'array' && b.kind === 'array') {
    return { kind: 'array', nullable, item: merge(a.item, b.item) };
  }
  if (a.kind === 'object' && b.kind === 'object') {
    return { kind: 'object', nullable, fields: mergeFields(a.fields, b.fields), name: '' };
  }
  if (isScalar(a) && isScalar(b)) {
    if (a.kind === b.kind) {
      return { kind: a.kind, nullable };
    }
    if ((a.kind === 'integer' && b.kind === 'number') || (a.kind === 'number' && b.kind === 'integer')) {
      return { kind: 'number', nullable };
    }
  }
  return { kind: 'unknown', nullable };
}

// ---------------------------------------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------------------------------------

const words = (text: string): string[] =>
  text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean);

const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export function pascal(text: string, fallback: string): string {
  const name = words(text).map(capitalize).join('');
  if (!name) {
    return fallback;
  }
  return /^\d/.test(name) ? `T${name}` : name;
}

export function camel(text: string, fallback: string): string {
  const [first, ...rest] = words(text);
  const name = first ? first.toLowerCase() + rest.map(capitalize).join('') : fallback;
  return /^\d/.test(name) ? `_${name}` : name;
}

export function snake(text: string, fallback: string): string {
  const name = words(text).map(word => word.toLowerCase()).join('_') || fallback;
  return /^\d/.test(name) ? `_${name}` : name;
}

const GO_INITIALISMS = new Set(['API', 'ASCII', 'CPU', 'CSS', 'DNS', 'EOF', 'GUID', 'HTML', 'HTTP', 'HTTPS', 'ID', 'IP', 'JSON', 'LHS', 'QPS', 'RAM', 'RHS', 'RPC', 'SLA', 'SMTP', 'SQL', 'SSH', 'TCP', 'TLS', 'TTL', 'UDP', 'UI', 'UID', 'UUID', 'URI', 'URL', 'UTF8', 'VM', 'XML', 'XSRF', 'XSS']);

export function goName(text: string): string {
  const name = words(text).map(word => (GO_INITIALISMS.has(word.toUpperCase()) ? word.toUpperCase() : capitalize(word))).join('');
  return !name ? 'Field' : /^\d/.test(name) ? `F${name}` : name;
}

export const JAVA_KEYWORDS = new Set(['abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package', 'private', 'protected', 'public', 'record', 'return', 'short', 'static', 'strictfp', 'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'try', 'void', 'volatile', 'while', 'true', 'false', 'null']);
export const PYTHON_KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield']);

/** Returns `name`, or `name2`, `name3` and so on when it is already taken. Records the result in `used`. */
export function unique(name: string, used: Set<string>): string {
  let candidate = name;
  for (let n = 2; used.has(candidate); n++) {
    candidate = `${name}${n}`;
  }
  used.add(candidate);
  return candidate;
}

export function singular(name: string): string {
  if (/ies$/i.test(name) && name.length > 3) {
    return `${name.slice(0, -3)}y`;
  }
  if (/sses$/i.test(name)) {
    return name.slice(0, -2);
  }
  return /[^s]s$/i.test(name) && name.length > 3 ? name.slice(0, -1) : name;
}

/** Gives every object shape a type name and returns them parents first. */
export function nameObjects(root: ObjectShape, rootName: string): ObjectShape[] {
  const used = new Set<string>();
  const order: ObjectShape[] = [];
  const queue: { shape: Shape; hint: string }[] = [{ shape: root, hint: rootName }];
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { shape, hint } = next;
    if (shape.kind === 'array') {
      queue.push({ shape: shape.item, hint: singular(hint) });
    } else if (shape.kind === 'object') {
      shape.name = unique(pascal(hint, 'Item'), used);
      order.push(shape);
      for (const field of shape.fields) {
        queue.push({ shape: field.shape, hint: field.key });
      }
    }
  }
  return order;
}


export const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
