import { dump, loadAll } from 'js-yaml';

/** Converts a JSON document to YAML with two-space indents and no line wrapping. Throws on invalid JSON. */
export function jsonToYaml(json: string): string {
  return dump(JSON.parse(json), { indent: 2, lineWidth: -1 }).trimEnd();
}

/**
 * Converts YAML to formatted JSON. Anchors and aliases are expanded. A file with several `---` documents
 * becomes a JSON array with one item per document. Throws when the YAML is invalid or has no content.
 */
export function yamlToJson(yaml: string, indent: number | '\t'): string {
  const documents = loadAll(yaml);
  if (documents.length === 0) {
    throw new Error('The YAML has no content.');
  }
  return JSON.stringify(documents.length === 1 ? documents[0] : documents, null, indent);
}

/** The first line of a parser error. It ends with the position, for example `bad indentation (2:4)`. */
export function firstLine(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message.split('\n')[0] : fallback;
}
