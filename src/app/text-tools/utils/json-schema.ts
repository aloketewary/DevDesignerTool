export interface SchemaIssue {
  /** Where the problem is in the data, such as `$.items[0].name`. */
  readonly path: string;
  readonly message: string;
  readonly keyword: string;
}

export type SchemaResult =
  | { readonly kind: 'valid' }
  | { readonly kind: 'invalid'; readonly issues: readonly SchemaIssue[] }
  | { readonly kind: 'error'; readonly side: 'schema' | 'data'; readonly message: string };

const DRAFT_2020 = 'https://json-schema.org/draft/2020-12/schema';

/** `/items/0/name` as `$.items[0].name`. */
export function toPath(pointer: string): string {
  return pointer
    .split('/')
    .slice(1)
    .reduce((path, raw) => {
      const part = raw.replace(/~1/g, '/').replace(/~0/g, '~');
      return /^\d+$/.test(part) ? `${path}[${part}]` : /^[A-Za-z_$][\w$]*$/.test(part) ? `${path}.${part}` : `${path}[${JSON.stringify(part)}]`;
    }, '$');
}

export interface RawIssue {
  readonly instancePath: string;
  readonly keyword: string;
  readonly message?: string;
  readonly params: Record<string, unknown>;
}

export function describeIssue(issue: RawIssue): string {
  const base = issue.message ?? 'is not valid';
  switch (issue.keyword) {
    case 'additionalProperties':
      return `${base}: ${JSON.stringify(issue.params['additionalProperty'])}`;
    case 'enum':
      return `${base}: ${JSON.stringify(issue.params['allowedValues'])}`;
    case 'const':
      return `${base}: ${JSON.stringify(issue.params['allowedValue'])}`;
    default:
      return base;
  }
}

/**
 * Checks JSON data against a JSON Schema. Draft 2020-12 is used unless the schema names draft-07. The checker is
 * loaded on first use, because it is large. String formats such as `email` are not checked.
 */
export async function validateAgainstSchema(schemaText: string, dataText: string): Promise<SchemaResult> {
  let schema: Record<string, unknown>;
  let data: unknown;
  try {
    schema = JSON.parse(schemaText);
  } catch (error) {
    return { kind: 'error', side: 'schema', message: error instanceof Error ? error.message : 'Invalid JSON.' };
  }
  try {
    data = JSON.parse(dataText);
  } catch (error) {
    return { kind: 'error', side: 'data', message: error instanceof Error ? error.message : 'Invalid JSON.' };
  }
  if (typeof schema !== 'object' || schema === null) {
    return { kind: 'error', side: 'schema', message: 'A schema is a JSON object, or true or false.' };
  }
  const declared = typeof schema['$schema'] === 'string' ? (schema['$schema'] as string).replace(/#$/, '') : '';
  const draft07 = declared.includes('draft-07');
  const options = { allErrors: true, strict: false, validateFormats: false };
  try {
    let validate: ((value: unknown) => boolean) & { errors?: RawIssue[] | null };
    if (draft07) {
      const { default: Ajv } = await import('ajv');
      validate = new Ajv(options).compile(schema);
    } else {
      const { default: Ajv2020 } = await import('ajv/dist/2020');
      const copy = declared && declared !== DRAFT_2020 ? Object.fromEntries(Object.entries(schema).filter(([key]) => key !== '$schema')) : schema;
      validate = new Ajv2020(options).compile(copy);
    }
    if (validate(data)) {
      return { kind: 'valid' };
    }
    const issues = (validate.errors ?? []).map(issue => ({ path: toPath(issue.instancePath), message: describeIssue(issue), keyword: issue.keyword }));
    return { kind: 'invalid', issues };
  } catch (error) {
    return { kind: 'error', side: 'schema', message: error instanceof Error ? error.message : 'The schema could not be used.' };
  }
}
