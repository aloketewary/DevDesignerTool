import { CODE_LANGUAGES, CodeLanguage, jsonToCode } from './json-to-code';

const users = '[{"id":1,"name":"a"},{"id":2}]';
const sample = JSON.stringify({
  id: 1,
  user_name: 'a',
  tags: ['x'],
  address: { city: 'Paris', zip: null },
  scores: [1, 2.5],
  items: [{ sku: 'a', qty: 1 }, { sku: 'b' }],
});
const gen = (json: string, language: CodeLanguage, root = 'Root'): string => jsonToCode(json, language, root);

describe('jsonToCode', () => {
  it('merges array items and marks keys missing from some of them as optional', () => {
    expect(gen(users, 'typescript', 'User')).toBe('export interface User {\n  id: number;\n  name?: string;\n}');
    expect(gen(users, 'java', 'User')).toBe('public record User(\n    long id,\n    String name\n) {}');
    expect(gen(users, 'go', 'User')).toBe('type User struct {\n\tID   int64   `json:"id"`\n\tName *string `json:"name,omitempty"`\n}');
    expect(gen(users, 'python', 'User')).toBe(
      'from dataclasses import dataclass\nfrom typing import Optional\n\n\n@dataclass\nclass User:\n    id: int\n    name: Optional[str] = None'
    );
  });

  it('names nested types after their key, singular for arrays, and lists parents first', () => {
    const ts = gen(sample, 'typescript');
    expect(ts).toBe(
      [
        'export interface Root {',
        '  id: number;',
        '  user_name: string;',
        '  tags: string[];',
        '  address: Address;',
        '  scores: number[];',
        '  items: Item[];',
        '}',
        '',
        'export interface Address {',
        '  city: string;',
        '  zip: null;',
        '}',
        '',
        'export interface Item {',
        '  sku: string;',
        '  qty?: number;',
        '}',
      ].join('\n')
    );
  });

  it('writes Java records with Jackson names where the key differs, and boxes types in generics', () => {
    const code = gen(sample, 'java');
    expect(code.startsWith('import com.fasterxml.jackson.annotation.JsonProperty;\nimport java.util.List;\n\npublic record Root(')).toBeTrue();
    expect(code).toContain('    @JsonProperty("user_name") String userName,');
    expect(code).toContain('    List<Double> scores,');
    expect(code).toContain('\n\nrecord Item(\n    String sku,\n    Long qty\n) {}');
    expect(code).toContain('    Object zip');
  });

  it('writes aligned Go structs with initialisms and pointers for optional fields', () => {
    const code = gen(sample, 'go');
    expect(code).toContain('\tID       int64     `json:"id"`');
    expect(code).toContain('\tUserName string    `json:"user_name"`');
    expect(code).toContain('\tScores   []float64 `json:"scores"`');
    expect(code).toContain('\tQty *int64 `json:"qty,omitempty"`');
    expect(code).toContain('\tZip  any    `json:"zip"`');
  });

  it('writes Python dataclasses with children first and defaults last', () => {
    const code = gen('{"name":"a","nick":null,"home":{"city":"x"}}', 'python');
    expect(code).toBe(
      [
        'from dataclasses import dataclass',
        'from typing import Any',
        '',
        '',
        '@dataclass',
        'class Home:',
        '    city: str',
        '',
        '',
        '@dataclass',
        'class Root:',
        '    name: str',
        '    nick: Any',
        '    home: Home',
      ].join('\n')
    );
  });

  it('makes a field nullable when a sample has null', () => {
    const json = '[{"a":1},{"a":null}]';
    expect(gen(json, 'typescript')).toContain('a: number | null;');
    expect(gen(json, 'java')).toContain('Long a');
    expect(gen(json, 'go')).toContain('*int64');
    expect(gen(json, 'python')).toContain('a: Optional[int]');
  });

  it('widens integers to numbers and mixed kinds to unknown', () => {
    expect(gen('[{"n":1},{"n":2.5}]', 'typescript')).toContain('n: number;');
    expect(gen('[{"n":1},{"n":"x"}]', 'typescript')).toContain('n: unknown;');
    expect(gen('{"list":[]}', 'typescript')).toContain('list: unknown[];');
    expect(gen('{"list":[[1],["a"]]}', 'typescript')).toContain('list: unknown[][];');
  });

  it('wraps a union in parentheses before the array brackets', () => {
    expect(gen('{"list":[1,null]}', 'typescript')).toContain('list: (number | null)[];');
  });

  it('quotes keys that are not identifiers and renames reserved or clashing names', () => {
    expect(gen('{"first-name":"a"}', 'typescript')).toContain('"first-name": string;');
    expect(gen('{"class":1,"a-b":1,"aB":2}', 'java')).toContain('long class_');
    expect(gen('{"a-b":1,"aB":2}', 'java')).toContain('long aB2');
    expect(gen('{"from":1}', 'python')).toContain('from_: int');
    expect(gen('{"firstName":"a"}', 'python')).toContain('first_name: str  # JSON key: "firstName"');
  });

  it('gives repeated type names a number', () => {
    const code = gen('{"a":{"address":{"x":1}},"b":{"address":{"y":1}}}', 'typescript');
    expect(code).toContain('export interface Address {\n  x: number;\n}');
    expect(code).toContain('export interface Address2 {\n  y: number;\n}');
  });

  it('rejects input that cannot become a type', () => {
    expect(() => gen('{bad', 'typescript')).toThrow();
    expect(() => gen('42', 'typescript')).toThrowError(/object/);
    expect(() => gen('[1,2]', 'go')).toThrowError(/object/);
    expect(() => gen('[]', 'go')).toThrowError(/object/);
  });
});

describe('jsonToCode, more languages', () => {
  const doc = JSON.stringify({
    id: 1,
    user_name: 'a',
    score: 2.5,
    tags: ['x'],
    nick: null,
    address: { city: 'Paris' },
    items: [{ sku: 'a', qty: 1 }, { sku: 'b' }],
    class: true,
  });

  it('writes something for every language in the picker', () => {
    for (const { id } of CODE_LANGUAGES) {
      expect(gen(doc, id).length).withContext(id).toBeGreaterThan(40);
    }
    expect(new Set(CODE_LANGUAGES.map(language => language.id)).size).toBe(CODE_LANGUAGES.length);
  });

  it('writes C# records with JsonPropertyName and nullable members', () => {
    const code = gen(doc, 'csharp');
    expect(code.startsWith('using System.Collections.Generic;\nusing System.Text.Json.Serialization;\n\npublic record Root(')).toBeTrue();
    expect(code).toContain('[property: JsonPropertyName("user_name")] string UserName,');
    expect(code).toContain('List<Item> Items');
    expect(code).toContain('[property: JsonPropertyName("qty")] long? Qty');
    expect(code).toContain('object? Nick');
  });

  it('writes Kotlin data classes with SerialName, defaults for missing keys and backticked keywords', () => {
    const code = gen(doc, 'kotlin');
    expect(code).toContain('import kotlinx.serialization.SerialName\nimport kotlinx.serialization.Serializable\nimport kotlinx.serialization.json.JsonElement');
    expect(code).toContain('@SerialName("user_name") val userName: String,');
    expect(code).toContain('val qty: Long? = null');
    expect(code).toContain('val `class`: Boolean');
    expect(code).toContain('val nick: JsonElement');
  });

  it('writes Swift structs with CodingKeys only where a name changes', () => {
    const code = gen(doc, 'swift');
    expect(code).toContain('let userName: String');
    expect(code).toContain('case userName = "user_name"');
    expect(code).toContain('let qty: Int?');
    expect(code).toContain('AnyCodable');
    expect(gen('{"a":1}', 'swift')).not.toContain('CodingKeys');
    expect(gen('{"a":1}', 'swift')).not.toContain('AnyCodable');
  });

  it('writes Rust structs with serde attributes and raw identifiers', () => {
    const code = gen(doc, 'rust');
    expect(code).toContain('use serde::{Deserialize, Serialize};');
    expect(code).toContain('#[derive(Debug, Serialize, Deserialize)]\npub struct Root {');
    expect(code).toContain('    #[serde(default, skip_serializing_if = "Option::is_none")]\n    pub qty: Option<i64>,');
    expect(code).toContain('pub nick: serde_json::Value,');
    expect(gen('{"type":1,"userName":2}', 'rust')).toContain('pub r#type: i64,');
    expect(gen('{"userName":2}', 'rust')).toContain('#[serde(rename = "userName")]\n    pub user_name: i64,');
    expect(gen('{"self":1}', 'rust')).toContain('#[serde(rename = "self")]\n    pub self_: i64,');
  });

  it('writes Dart classes that decode and encode, with nested lists and optional keys', () => {
    const code = gen(doc, 'dart');
    expect(code).toContain('required this.id,');
    expect(code).toContain('this.qty,');
    expect(code).toContain("userName: json['user_name'] as String,");
    expect(code).toContain("score: (json['score'] as num).toDouble(),");
    expect(code).toContain("items: (json['items'] as List<dynamic>).map((e0) => Item.fromJson(e0 as Map<String, dynamic>)).toList(),");
    expect(code).toContain("qty: json['qty'] as int?,");
    expect(code).toContain("'items': items.map((e0) => e0.toJson()).toList(),");
    expect(code).toContain("if (qty != null) 'qty': qty,");
    expect(code).toContain('class_: json');
    expect(gen('{"a":[[1]]}', 'dart')).toContain("(json['a'] as List<dynamic>).map((e0) => (e0 as List<dynamic>).map((e1) => e1 as int).toList()).toList()");
  });

  it('writes PHP readonly classes with optional parameters last', () => {
    const code = gen('[{"a":1,"b":[1]},{"b":[2],"c":"x"}]', 'php');
    expect(code.startsWith('<?php\n\ndeclare(strict_types=1);\n\nfinal class Root\n{')).toBeTrue();
    const order = ['public readonly ?int $a = null', 'public readonly array $b', 'public readonly ?string $c = null'].map(text => code.indexOf(text));
    expect(order.every(index => index >= 0)).toBeTrue();
    expect(code.indexOf('array $b')).toBeLessThan(code.indexOf('?int $a'));
    expect(code).toContain('/** @var list<int> */');
  });

  it('writes Zod schemas with children first and inferred types', () => {
    const code = gen(doc, 'zod');
    expect(code.startsWith("import { z } from 'zod';")).toBeTrue();
    expect(code.indexOf('export const AddressSchema')).toBeLessThan(code.indexOf('export const RootSchema'));
    expect(code).toContain('qty: z.number().int().optional(),');
    expect(code).toContain('items: z.array(ItemSchema),');
    expect(code).toContain('export type Root = z.infer<typeof RootSchema>;');
    expect(gen('{"a":null,"b":[null,1]}', 'zod')).toContain('b: z.array(z.number().int().nullable()),');
  });

  it('writes Pydantic models with aliases for renamed keys', () => {
    const code = gen('{"firstName":"a","age":1,"nick":null}', 'pydantic');
    expect(code).toContain('from pydantic import BaseModel, ConfigDict, Field');
    expect(code).toContain('model_config = ConfigDict(populate_by_name=True)');
    expect(code).toContain('first_name: str = Field(alias="firstName")');
    expect(code).toContain('class Root(BaseModel):');
    expect(gen('{"a":1}', 'pydantic')).toContain('from pydantic import BaseModel\n');
  });

  it('writes a JSON Schema with required keys and nullable types', () => {
    const schema = JSON.parse(gen('[{"a":1,"n":null,"o":"x"},{"a":2,"n":"y"}]', 'jsonschema'));
    expect(schema.$schema).toContain('json-schema.org');
    expect(schema.title).toBe('Root');
    expect(schema.type).toBe('object');
    expect(schema.required).toEqual(['a', 'n']);
    expect(schema.properties.a).toEqual({ type: 'integer' });
    expect(schema.properties.n).toEqual({ type: ['string', 'null'] });
    expect(schema.properties.o).toEqual({ type: 'string' });
  });
});
