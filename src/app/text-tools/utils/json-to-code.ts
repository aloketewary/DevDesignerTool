import { go, java, python, typescript } from './json-emitters';
import { csharp, dart, jsonSchema, kotlin, php, pydantic, rust, swift, zod } from './json-emitters-more';
import { inferShape, nameObjects, ObjectShape } from './json-shape';

export type CodeLanguage =
  | 'typescript'
  | 'zod'
  | 'java'
  | 'kotlin'
  | 'csharp'
  | 'go'
  | 'rust'
  | 'swift'
  | 'dart'
  | 'python'
  | 'pydantic'
  | 'php'
  | 'jsonschema';

export interface CodeLanguageOption {
  readonly id: CodeLanguage;
  /** Shown in the picker. It names the language and the kind of type that is written. */
  readonly label: string;
}

export const CODE_LANGUAGES: readonly CodeLanguageOption[] = [
  { id: 'typescript', label: 'TypeScript (interfaces)' },
  { id: 'zod', label: 'TypeScript (Zod schemas)' },
  { id: 'java', label: 'Java (records)' },
  { id: 'kotlin', label: 'Kotlin (data classes)' },
  { id: 'csharp', label: 'C# (records)' },
  { id: 'go', label: 'Go (structs)' },
  { id: 'rust', label: 'Rust (serde structs)' },
  { id: 'swift', label: 'Swift (Codable structs)' },
  { id: 'dart', label: 'Dart (classes)' },
  { id: 'python', label: 'Python (dataclasses)' },
  { id: 'pydantic', label: 'Python (Pydantic models)' },
  { id: 'php', label: 'PHP (classes)' },
  { id: 'jsonschema', label: 'JSON Schema' },
];

const EMITTERS: Readonly<Record<CodeLanguage, (types: readonly ObjectShape[]) => string>> = {
  typescript,
  zod,
  java,
  kotlin,
  csharp,
  go,
  rust,
  swift,
  dart,
  python,
  pydantic,
  php,
  jsonschema: jsonSchema,
};

/**
 * Generates type declarations from a JSON sample. Objects in an array are merged into one type, a key missing
 * from some of them becomes optional, and a null makes the field nullable. Throws on invalid JSON or when the
 * top level is neither an object nor an array of objects.
 */
export function jsonToCode(json: string, language: CodeLanguage, rootName: string): string {
  let shape = inferShape(JSON.parse(json));
  while (shape.kind === 'array') {
    shape = shape.item;
  }
  if (shape.kind !== 'object') {
    throw new Error('The top level must be an object, or an array of objects.');
  }
  const types = nameObjects(shape, rootName);
  return EMITTERS[language](types);
}
