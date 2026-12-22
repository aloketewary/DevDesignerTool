import { camel, IDENTIFIER, ObjectShape, pascal, PYTHON_KEYWORDS, Shape, snake, unique } from './json-shape';

const KOTLIN_KEYWORDS = new Set(['as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in', 'interface', 'is', 'null', 'object', 'package', 'return', 'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while']);
const SWIFT_KEYWORDS = new Set(['associatedtype', 'class', 'deinit', 'enum', 'extension', 'fileprivate', 'func', 'import', 'init', 'inout', 'internal', 'let', 'open', 'operator', 'private', 'protocol', 'public', 'rethrows', 'static', 'struct', 'subscript', 'typealias', 'var', 'break', 'case', 'continue', 'default', 'defer', 'do', 'else', 'fallthrough', 'for', 'guard', 'if', 'in', 'repeat', 'return', 'switch', 'where', 'while', 'as', 'catch', 'false', 'is', 'nil', 'super', 'self', 'throw', 'throws', 'true', 'try', 'Type', 'Protocol']);
const RUST_KEYWORDS = new Set(['as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while', 'abstract', 'become', 'box', 'do', 'final', 'macro', 'override', 'priv', 'try', 'typeof', 'unsized', 'virtual', 'yield']);
/** Keywords that cannot be written as raw identifiers (`r#name`). */
const RUST_NO_RAW = new Set(['crate', 'self', 'Self', 'super']);
const DART_KEYWORDS = new Set(['abstract', 'as', 'assert', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'do', 'else', 'enum', 'extends', 'false', 'final', 'finally', 'for', 'if', 'implements', 'import', 'in', 'is', 'late', 'new', 'null', 'on', 'part', 'required', 'rethrow', 'return', 'super', 'switch', 'this', 'throw', 'true', 'try', 'var', 'void', 'while', 'with', 'yield']);

const isUnknown = (shape: Shape): boolean => shape.kind === 'unknown' || shape.kind === 'null' || shape.kind === 'none';
const quote = (text: string): string => JSON.stringify(text);

/** A field is nullable in the target language when the sample had a null or a missing key. */
const nullableField = (field: { readonly shape: Shape; readonly optional: boolean }): boolean => field.optional || field.shape.nullable;

// ---------------------------------------------------------------------------------------------------------
// C#
// ---------------------------------------------------------------------------------------------------------

export function csharp(types: readonly ObjectShape[]): string {
  let usesList = false;
  let usesProperty = false;
  const type = (shape: Shape, nullable: boolean): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'string';
        break;
      case 'boolean':
        base = 'bool';
        break;
      case 'integer':
        base = 'long';
        break;
      case 'number':
        base = 'double';
        break;
      case 'array':
        usesList = true;
        base = `List<${type(shape.item, shape.item.nullable)}>`;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        base = 'object';
    }
    return nullable ? `${base}?` : base;
  };
  const records = types.map(object => {
    const used = new Set<string>();
    const parameters = object.fields.map(field => {
      const name = unique(pascal(field.key, 'Field'), used);
      const attribute = name === field.key ? '' : `[property: JsonPropertyName(${quote(field.key)})] `;
      usesProperty ||= attribute !== '';
      return `    ${attribute}${type(field.shape, nullableField(field))} ${name}`;
    });
    return parameters.length ? `public record ${object.name}(\n${parameters.join(',\n')}\n);` : `public record ${object.name}();`;
  });
  const usings = [usesList ? 'using System.Collections.Generic;' : '', usesProperty ? 'using System.Text.Json.Serialization;' : ''].filter(Boolean);
  return [...(usings.length ? [usings.join('\n')] : []), ...records].join('\n\n');
}

// ---------------------------------------------------------------------------------------------------------
// Kotlin
// ---------------------------------------------------------------------------------------------------------

export function kotlin(types: readonly ObjectShape[]): string {
  let usesRename = false;
  let usesElement = false;
  const type = (shape: Shape): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'String';
        break;
      case 'boolean':
        base = 'Boolean';
        break;
      case 'integer':
        base = 'Long';
        break;
      case 'number':
        base = 'Double';
        break;
      case 'array':
        base = `List<${type(shape.item)}>`;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        usesElement = true;
        base = 'JsonElement';
    }
    return shape.nullable && shape.kind !== 'null' ? `${base}?` : base;
  };
  const classes = types.map(object => {
    const used = new Set<string>();
    const parameters = object.fields.map(field => {
      const name = unique(camel(field.key, 'field'), used);
      const written = KOTLIN_KEYWORDS.has(name) ? `\`${name}\`` : name;
      const rename = name === field.key ? '' : `@SerialName(${quote(field.key)}) `;
      usesRename ||= rename !== '';
      let annotation = type(field.shape);
      if (field.optional && !annotation.endsWith('?')) {
        annotation += '?';
      }
      return `    ${rename}val ${written}: ${annotation}${field.optional ? ' = null' : ''}`;
    });
    const body = parameters.length ? `data class ${object.name}(\n${parameters.join(',\n')}\n)` : `class ${object.name}`;
    return `@Serializable\n${body}`;
  });
  const imports = [
    usesRename ? 'import kotlinx.serialization.SerialName' : '',
    'import kotlinx.serialization.Serializable',
    usesElement ? 'import kotlinx.serialization.json.JsonElement' : '',
  ].filter(Boolean);
  return [imports.join('\n'), ...classes].join('\n\n');
}

// ---------------------------------------------------------------------------------------------------------
// Swift
// ---------------------------------------------------------------------------------------------------------

export function swift(types: readonly ObjectShape[]): string {
  let usesAny = false;
  const type = (shape: Shape, nullable: boolean): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'String';
        break;
      case 'boolean':
        base = 'Bool';
        break;
      case 'integer':
        base = 'Int';
        break;
      case 'number':
        base = 'Double';
        break;
      case 'array':
        base = `[${type(shape.item, shape.item.nullable)}]`;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        usesAny = true;
        base = 'AnyCodable';
    }
    return nullable ? `${base}?` : base;
  };
  const written = (name: string): string => (SWIFT_KEYWORDS.has(name) ? `\`${name}\`` : name);
  const structs = types.map(object => {
    const used = new Set<string>();
    const rows = object.fields.map(field => ({ key: field.key, name: unique(camel(field.key, 'field'), used), type: type(field.shape, nullableField(field)) }));
    const lines = rows.map(row => `    let ${written(row.name)}: ${row.type}`);
    if (rows.some(row => row.name !== row.key)) {
      const cases = rows.map(row => `        case ${written(row.name)}${row.name === row.key ? '' : ` = ${quote(row.key)}`}`);
      lines.push('', '    enum CodingKeys: String, CodingKey {', ...cases, '    }');
    }
    return `struct ${object.name}: Codable {\n${lines.join('\n')}\n}`;
  });
  const header = ['import Foundation', ...(usesAny ? ['', '// AnyCodable is not in Swift. Use a type-erased Codable wrapper such as the AnyCodable package.'] : [])].join('\n');
  return [header, ...structs].join('\n\n');
}

// ---------------------------------------------------------------------------------------------------------
// Rust
// ---------------------------------------------------------------------------------------------------------

export function rust(types: readonly ObjectShape[]): string {
  const type = (shape: Shape): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'String';
        break;
      case 'boolean':
        base = 'bool';
        break;
      case 'integer':
        base = 'i64';
        break;
      case 'number':
        base = 'f64';
        break;
      case 'array':
        base = `Vec<${type(shape.item)}>`;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        // A JSON value can hold null itself, so it needs no Option.
        return 'serde_json::Value';
    }
    return shape.nullable ? `Option<${base}>` : base;
  };
  const structs = types.map(object => {
    const used = new Set<string>();
    const lines = object.fields.flatMap(field => {
      let name = unique(snake(field.key, 'field'), used);
      if (RUST_KEYWORDS.has(name)) {
        name = RUST_NO_RAW.has(name) ? `${name}_` : `r#${name}`;
      }
      let annotation = type(field.shape);
      const options: string[] = [];
      if (name.replace(/^r#/, '') !== field.key) {
        options.push(`rename = ${quote(field.key)}`);
      }
      if (field.optional) {
        options.push('default');
        if (!isUnknown(field.shape)) {
          options.push('skip_serializing_if = "Option::is_none"');
          annotation = annotation.startsWith('Option<') ? annotation : `Option<${annotation}>`;
        }
      }
      return [...(options.length ? [`    #[serde(${options.join(', ')})]`] : []), `    pub ${name}: ${annotation},`];
    });
    return `#[derive(Debug, Serialize, Deserialize)]\npub struct ${object.name} {\n${lines.join('\n')}\n}`;
  });
  return ['use serde::{Deserialize, Serialize};', ...structs].join('\n\n');
}

// ---------------------------------------------------------------------------------------------------------
// Dart
// ---------------------------------------------------------------------------------------------------------

const dartString = (text: string): string => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$')}'`;

export function dart(types: readonly ObjectShape[]): string {
  const base = (shape: Shape): string => {
    switch (shape.kind) {
      case 'string':
        return 'String';
      case 'boolean':
        return 'bool';
      case 'integer':
        return 'int';
      case 'number':
        return 'double';
      case 'array':
        return `List<${type(shape.item, shape.item.nullable)}>`;
      case 'object':
        return shape.name;
      default:
        return 'dynamic';
    }
  };
  const type = (shape: Shape, nullable: boolean): string => (nullable && !isUnknown(shape) ? `${base(shape)}?` : base(shape));

  /** The expression that turns decoded JSON in `expr` into the field's Dart value. */
  const parse = (shape: Shape, expr: string, nullable: boolean, depth: number): string => {
    const q = nullable ? '?' : '';
    switch (shape.kind) {
      case 'string':
      case 'boolean':
      case 'integer':
        return `${expr} as ${base(shape)}${q}`;
      case 'number':
        return nullable ? `(${expr} as num?)?.toDouble()` : `(${expr} as num).toDouble()`;
      case 'object': {
        const build = `${shape.name}.fromJson(${expr} as Map<String, dynamic>)`;
        return nullable ? `${expr} == null ? null : ${build}` : build;
      }
      case 'array': {
        const item = `e${depth}`;
        const mapped = `(${expr} as List<dynamic>).map((${item}) => ${parse(shape.item, item, shape.item.nullable, depth + 1)}).toList()`;
        return nullable ? `${expr} == null ? null : ${mapped}` : mapped;
      }
      default:
        return expr;
    }
  };

  /** The expression that turns the field's Dart value in `expr` back into JSON-encodable data. */
  const dump = (shape: Shape, expr: string, nullable: boolean, depth: number): string => {
    const q = nullable ? '?' : '';
    if (shape.kind === 'object') {
      return `${expr}${q}.toJson()`;
    }
    if (shape.kind === 'array') {
      const item = `e${depth}`;
      const inner = dump(shape.item, item, shape.item.nullable, depth + 1);
      return inner === item ? expr : `${expr}${q}.map((${item}) => ${inner}).toList()`;
    }
    return expr;
  };

  const classes = types.map(object => {
    const used = new Set<string>();
    const fields = object.fields.map(field => {
      const raw = camel(field.key, 'field');
      const name = unique(DART_KEYWORDS.has(raw) ? `${raw}_` : raw, used);
      return { key: field.key, name, shape: field.shape, optional: field.optional, nullable: nullableField(field) };
    });
    const constructor = fields.map(field => `    ${field.optional ? '' : 'required '}this.${field.name},`);
    const declarations = fields.map(field => `  final ${type(field.shape, field.nullable)} ${field.name};`);
    const decode = fields.map(field => `        ${field.name}: ${parse(field.shape, `json[${dartString(field.key)}]`, field.nullable, 0)},`);
    const encode = fields.map(field => {
      const entry = `${dartString(field.key)}: ${dump(field.shape, field.name, field.nullable, 0)},`;
      return `        ${field.optional ? `if (${field.name} != null) ` : ''}${entry}`;
    });
    const head = fields.length ? `  const ${object.name}({\n${constructor.join('\n')}\n  });` : `  const ${object.name}();`;
    return [
      `class ${object.name} {`,
      head,
      '',
      ...declarations,
      '',
      `  factory ${object.name}.fromJson(Map<String, dynamic> json) => ${object.name}(`,
      ...decode,
      '      );',
      '',
      '  Map<String, dynamic> toJson() => {',
      ...encode,
      '      };',
      '}',
    ].join('\n');
  });
  return classes.join('\n\n');
}

// ---------------------------------------------------------------------------------------------------------
// PHP
// ---------------------------------------------------------------------------------------------------------

export function php(types: readonly ObjectShape[]): string {
  const doc = (shape: Shape): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'string';
        break;
      case 'boolean':
        base = 'bool';
        break;
      case 'integer':
        base = 'int';
        break;
      case 'number':
        base = 'float';
        break;
      case 'array':
        base = `list<${doc(shape.item)}>`;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        base = 'mixed';
    }
    return shape.nullable && base !== 'mixed' ? `${base}|null` : base;
  };
  const type = (shape: Shape, nullable: boolean): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'string';
        break;
      case 'boolean':
        base = 'bool';
        break;
      case 'integer':
        base = 'int';
        break;
      case 'number':
        base = 'float';
        break;
      case 'array':
        base = 'array';
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        return 'mixed';
    }
    return nullable ? `?${base}` : base;
  };
  const classes = types.map(object => {
    const used = new Set<string>();
    const rows = object.fields.map(field => {
      const raw = camel(field.key, 'field');
      return { name: unique(raw === 'this' ? 'this_' : raw, used), field };
    });
    const ordered = [...rows.filter(row => !row.field.optional), ...rows.filter(row => row.field.optional)];
    const parameters = ordered.flatMap(({ name, field }) => {
      const nullable = nullableField(field);
      const docType = nullable && !field.shape.nullable ? `${doc(field.shape)}|null` : doc(field.shape);
      const tag = field.shape.kind === 'array' ? [`        /** @var ${docType} */`] : [];
      return [...tag, `        public readonly ${type(field.shape, nullable)} $${name}${field.optional ? ' = null' : ''},`];
    });
    const constructor = parameters.length ? `    public function __construct(\n${parameters.join('\n')}\n    ) {\n    }` : '    public function __construct()\n    {\n    }';
    return `final class ${object.name}\n{\n${constructor}\n}`;
  });
  return ['<?php', 'declare(strict_types=1);', ...classes].join('\n\n');
}

// ---------------------------------------------------------------------------------------------------------
// Zod, Pydantic and JSON Schema
// ---------------------------------------------------------------------------------------------------------

export function zod(types: readonly ObjectShape[]): string {
  const expression = (shape: Shape): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'z.string()';
        break;
      case 'boolean':
        base = 'z.boolean()';
        break;
      case 'integer':
        base = 'z.number().int()';
        break;
      case 'number':
        base = 'z.number()';
        break;
      case 'array':
        base = `z.array(${expression(shape.item)})`;
        break;
      case 'object':
        base = `${shape.name}Schema`;
        break;
      case 'null':
        return 'z.null()';
      default:
        base = 'z.unknown()';
    }
    return shape.nullable ? `${base}.nullable()` : base;
  };
  // Children go first so every schema exists before another one refers to it.
  const schemas = [...types].reverse().map(object => {
    const lines = object.fields.map(field => {
      const key = IDENTIFIER.test(field.key) ? field.key : quote(field.key);
      return `  ${key}: ${expression(field.shape)}${field.optional ? '.optional()' : ''},`;
    });
    return `export const ${object.name}Schema = z.object({${lines.length ? `\n${lines.join('\n')}\n` : ''}});`;
  });
  const aliases = types.map(object => `export type ${object.name} = z.infer<typeof ${object.name}Schema>;`);
  return ["import { z } from 'zod';", ...schemas, aliases.join('\n')].join('\n\n');
}

export function pydantic(types: readonly ObjectShape[]): string {
  let usesAny = false;
  let usesList = false;
  let usesOptional = false;
  let usesField = false;
  let usesConfig = false;
  const type = (shape: Shape): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
        base = 'str';
        break;
      case 'boolean':
        base = 'bool';
        break;
      case 'integer':
        base = 'int';
        break;
      case 'number':
        base = 'float';
        break;
      case 'array':
        usesList = true;
        base = `List[${type(shape.item)}]`;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        usesAny = true;
        base = 'Any';
    }
    if (shape.nullable && shape.kind !== 'null') {
      usesOptional = true;
      return `Optional[${base}]`;
    }
    return base;
  };
  const classes = [...types].reverse().map(object => {
    const used = new Set<string>();
    const rows = object.fields.map(field => {
      const raw = snake(field.key, 'field');
      const name = unique(PYTHON_KEYWORDS.has(raw) ? `${raw}_` : raw, used);
      let annotation = type(field.shape);
      if (field.optional && !annotation.startsWith('Optional[')) {
        usesOptional = true;
        annotation = `Optional[${annotation}]`;
      }
      let value = '';
      if (name !== field.key) {
        usesField = true;
        usesConfig = true;
        value = ` = Field(${field.optional ? 'default=None, ' : ''}alias=${quote(field.key)})`;
      } else if (field.optional) {
        value = ' = None';
      }
      return `    ${name}: ${annotation}${value}`;
    });
    const config = rows.some(row => row.includes('Field(')) ? ['    model_config = ConfigDict(populate_by_name=True)', ''] : [];
    return `class ${object.name}(BaseModel):\n${[...config, ...rows].join('\n') || '    pass'}`;
  });
  const typing = [usesAny ? 'Any' : '', usesList ? 'List' : '', usesOptional ? 'Optional' : ''].filter(Boolean);
  const pydanticNames = ['BaseModel', usesConfig ? 'ConfigDict' : '', usesField ? 'Field' : ''].filter(Boolean);
  const header = [...(typing.length ? [`from typing import ${typing.join(', ')}`, ''] : []), `from pydantic import ${pydanticNames.join(', ')}`].join('\n');
  return [header, ...classes].join('\n\n\n');
}

export function jsonSchema(types: readonly ObjectShape[]): string {
  const node = (shape: Shape): Record<string, unknown> => {
    let out: Record<string, unknown>;
    switch (shape.kind) {
      case 'string':
      case 'integer':
      case 'number':
      case 'boolean':
      case 'null':
        out = { type: shape.kind };
        break;
      case 'array':
        out = { type: 'array', items: node(shape.item) };
        break;
      case 'object': {
        const required = shape.fields.filter(field => !field.optional).map(field => field.key);
        out = {
          type: 'object',
          properties: Object.fromEntries(shape.fields.map(field => [field.key, node(field.shape)])),
          ...(required.length ? { required } : {}),
        };
        break;
      }
      default:
        return {};
    }
    return shape.nullable && shape.kind !== 'null' ? { ...out, type: [out['type'], 'null'] } : out;
  };
  const root = types[0];
  return JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', title: root.name, ...node(root) }, null, 2);
}
