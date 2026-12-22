import {
  camel,
  goName,
  IDENTIFIER,
  JAVA_KEYWORDS,
  ObjectShape,
  PYTHON_KEYWORDS,
  Shape,
  snake,
  unique,
} from './json-shape';

// ---------------------------------------------------------------------------------------------------------
// Emitters
// ---------------------------------------------------------------------------------------------------------


export function typescript(types: readonly ObjectShape[]): string {
  const type = (shape: Shape): string => {
    let base: string;
    switch (shape.kind) {
      case 'string':
      case 'boolean':
        base = shape.kind;
        break;
      case 'integer':
      case 'number':
        base = 'number';
        break;
      case 'array': {
        const inner = type(shape.item);
        base = inner.includes(' | ') ? `(${inner})[]` : `${inner}[]`;
        break;
      }
      case 'object':
        base = shape.name;
        break;
      case 'null':
        return 'null';
      default:
        base = 'unknown';
    }
    return shape.nullable ? `${base} | null` : base;
  };
  return types
    .map(object => {
      const lines = object.fields.map(field => {
        const key = IDENTIFIER.test(field.key) ? field.key : JSON.stringify(field.key);
        return `  ${key}${field.optional ? '?' : ''}: ${type(field.shape)};`;
      });
      return `export interface ${object.name} {\n${lines.join('\n')}\n}`;
    })
    .join('\n\n');
}

export function java(types: readonly ObjectShape[]): string {
  let usesList = false;
  let usesProperty = false;
  const type = (shape: Shape, boxed: boolean): string => {
    switch (shape.kind) {
      case 'string':
        return 'String';
      case 'boolean':
        return boxed ? 'Boolean' : 'boolean';
      case 'integer':
        return boxed ? 'Long' : 'long';
      case 'number':
        return boxed ? 'Double' : 'double';
      case 'array':
        usesList = true;
        return `List<${type(shape.item, true)}>`;
      case 'object':
        return shape.name;
      default:
        return 'Object';
    }
  };
  const records = types.map((object, index) => {
    const used = new Set<string>();
    const components = object.fields.map(field => {
      const raw = camel(field.key, 'field');
      const name = unique(JAVA_KEYWORDS.has(raw) ? `${raw}_` : raw, used);
      const annotation = name === field.key ? '' : '@JsonProperty(' + JSON.stringify(field.key) + ') ';
      usesProperty ||= annotation !== '';
      return `    ${annotation}${type(field.shape, field.optional || field.shape.nullable)} ${name}`;
    });
    const modifier = index === 0 ? 'public ' : '';
    return components.length ? `${modifier}record ${object.name}(\n${components.join(',\n')}\n) {}` : `${modifier}record ${object.name}() {}`;
  });
  const imports = [usesProperty ? 'import com.fasterxml.jackson.annotation.JsonProperty;' : '', usesList ? 'import java.util.List;' : ''].filter(Boolean);
  return [...(imports.length ? [imports.join('\n')] : []), ...records].join('\n\n');
}

export function go(types: readonly ObjectShape[]): string {
  const type = (shape: Shape, pointer: boolean): string => {
    let base: string;
    let pointable = true;
    switch (shape.kind) {
      case 'string':
      case 'boolean':
        base = shape.kind === 'string' ? 'string' : 'bool';
        break;
      case 'integer':
        base = 'int64';
        break;
      case 'number':
        base = 'float64';
        break;
      case 'array':
        base = `[]${type(shape.item, false)}`;
        pointable = false;
        break;
      case 'object':
        base = shape.name;
        break;
      default:
        base = 'any';
        pointable = false;
    }
    return pointer && pointable ? `*${base}` : base;
  };
  return types
    .map(object => {
      const used = new Set<string>();
      const rows = object.fields.map(field => ({
        name: unique(goName(field.key), used),
        type: type(field.shape, field.optional || field.shape.nullable),
        tag: `\`json:"${field.key.replace(/["`\\]/g, '')}${field.optional ? ',omitempty' : ''}"\``,
      }));
      const nameWidth = Math.max(0, ...rows.map(row => row.name.length));
      const typeWidth = Math.max(0, ...rows.map(row => row.type.length));
      const lines = rows.map(row => `\t${row.name.padEnd(nameWidth)} ${row.type.padEnd(typeWidth)} ${row.tag}`);
      return `type ${object.name} struct {\n${lines.join('\n')}\n}`;
    })
    .join('\n\n');
}

export function python(types: readonly ObjectShape[]): string {
  let usesAny = false;
  let usesOptional = false;
  let usesList = false;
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
  // Children go first so every class exists before a field refers to it. Fields with a default go last.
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
      const note = name === field.key ? '' : `  # JSON key: ${JSON.stringify(field.key)}`;
      return { optional: field.optional, text: `    ${name}: ${annotation}${field.optional ? ' = None' : ''}${note}` };
    });
    const lines = [...rows.filter(row => !row.optional), ...rows.filter(row => row.optional)].map(row => row.text);
    return `@dataclass\nclass ${object.name}:\n${lines.length ? lines.join('\n') : '    pass'}`;
  });
  const typing = [usesAny ? 'Any' : '', usesList ? 'List' : '', usesOptional ? 'Optional' : ''].filter(Boolean);
  const header = ['from dataclasses import dataclass', ...(typing.length ? [`from typing import ${typing.join(', ')}`] : [])].join('\n');
  return [header, ...classes].join('\n\n\n');
}
