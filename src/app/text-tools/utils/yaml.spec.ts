import { firstLine, jsonToYaml, yamlToJson } from './yaml';

describe('jsonToYaml', () => {
  it('writes block YAML and quotes strings that would read as another type', () => {
    expect(jsonToYaml('{"a":1,"b":["x",{"c":null}],"n":"123","t":"true","e":""}')).toBe(
      "a: 1\nb:\n  - x\n  - c: null\n'n': '123'\nt: 'true'\ne: ''"
    );
  });

  it('writes multi-line strings as block scalars', () => {
    expect(jsonToYaml('{"s":"one\\ntwo"}')).toBe('s: |-\n  one\n  two');
  });

  it('does not wrap long lines', () => {
    const long = 'word '.repeat(40).trim();
    expect(jsonToYaml(JSON.stringify({ text: long }))).toBe(`text: ${long}`);
  });

  it('throws on invalid JSON', () => {
    expect(() => jsonToYaml('{bad')).toThrow();
  });
});

describe('yamlToJson', () => {
  it('converts maps, lists and scalars', () => {
    expect(yamlToJson('a: 1\nb: [x, y]\nc: true\nd: ~\n', 2)).toBe('{\n  "a": 1,\n  "b": [\n    "x",\n    "y"\n  ],\n  "c": true,\n  "d": null\n}');
  });

  it('expands anchors and aliases', () => {
    expect(JSON.parse(yamlToJson('base: &b {k: v}\ncopy: *b', 2))).toEqual({ base: { k: 'v' }, copy: { k: 'v' } });
  });

  it('turns several documents into an array', () => {
    expect(JSON.parse(yamlToJson('a: 1\n---\nb: 2', 2))).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('uses the requested indent', () => {
    expect(yamlToJson('a: 1', 4)).toBe('{\n    "a": 1\n}');
    expect(yamlToJson('a: 1', '\t')).toBe('{\n\t"a": 1\n}');
  });

  it('rejects an empty or comment-only file', () => {
    expect(() => yamlToJson('', 2)).toThrowError('The YAML has no content.');
    expect(() => yamlToJson('# nothing', 2)).toThrowError('The YAML has no content.');
  });

  it('reports the position of a syntax error on one line', () => {
    try {
      yamlToJson('a: 1\n  b: 2', 2);
      fail('expected an error');
    } catch (error) {
      expect(firstLine(error, 'x')).toBe('bad indentation of a mapping entry (2:4)');
    }
  });
});

describe('round trip', () => {
  it('keeps the data', () => {
    const data = { name: 'x', list: [1, 2.5, null, true], nested: { a: [{ b: 'c' }] } };
    expect(JSON.parse(yamlToJson(jsonToYaml(JSON.stringify(data)), 2))).toEqual(data);
  });
});
