import { appendParam, checkTools, exampleTools, exportTools, hasChildren, newParam, newTool, removeParam, takesEnum, updateParam } from './tool-schema';

const weather = () =>
  newTool({
    name: 'get_weather',
    description: 'Get the weather.',
    params: [
      newParam({ name: 'city', description: 'City name', required: true }),
      newParam({ name: 'unit', description: 'Unit', enumText: 'celsius, fahrenheit', defaultText: 'celsius' }),
    ],
  });

const parse = (text: string) => JSON.parse(text);

describe('tool schema', () => {
  describe('exports', () => {
    it('writes the MCP tools/list result with an inputSchema', () => {
      const { text, notes } = exportTools([weather()], 'mcp');
      expect(notes).toEqual([]);
      expect(parse(text)).toEqual({
        tools: [
          {
            name: 'get_weather',
            description: 'Get the weather.',
            inputSchema: {
              type: 'object',
              properties: {
                city: { type: 'string', description: 'City name' },
                unit: { type: 'string', description: 'Unit', enum: ['celsius', 'fahrenheit'], default: 'celsius' },
              },
              required: ['city'],
            },
          },
        ],
      });
    });

    it('writes OpenAI function tools', () => {
      const [tool] = parse(exportTools([weather()], 'openai').text);
      expect(tool.type).toBe('function');
      expect(tool.function.name).toBe('get_weather');
      expect(tool.function.parameters.required).toEqual(['city']);
      expect(tool.function.strict).toBeUndefined();
    });

    it('rewrites OpenAI tools for strict mode and reports the changes', () => {
      const { text, notes } = exportTools([weather()], 'openai', true);
      const [tool] = parse(text);
      expect(tool.function.strict).toBeTrue();
      expect(tool.function.parameters.additionalProperties).toBeFalse();
      expect(tool.function.parameters.required).toEqual(['city', 'unit']);
      expect(notes.some(note => note.startsWith('get_weather: $.unit was optional'))).toBeTrue();
    });

    it('writes Anthropic tools with input_schema', () => {
      const [tool] = parse(exportTools([weather()], 'anthropic').text);
      expect(Object.keys(tool)).toEqual(['name', 'description', 'input_schema']);
      expect(tool.input_schema.properties.city.type).toBe('string');
    });

    it('writes Gemini function declarations in one tool entry', () => {
      const [entry] = parse(exportTools([weather(), exampleTools()[1]], 'gemini').text);
      expect(entry.functionDeclarations.map((declaration: { name: string }) => declaration.name)).toEqual(['get_weather', 'create_ticket']);
      expect(entry.functionDeclarations[0].parameters.type).toBe('object');
    });

    it('gives a tool without parameters an empty object schema, or none for Gemini', () => {
      const bare = newTool({ name: 'ping', description: 'Check the server.' });
      expect(parse(exportTools([bare], 'mcp').text).tools[0].inputSchema).toEqual({ type: 'object', additionalProperties: false });
      expect(parse(exportTools([bare], 'anthropic').text)[0].input_schema).toEqual({ type: 'object', properties: {} });
      expect(parse(exportTools([bare], 'openai').text)[0].function.parameters).toEqual({ type: 'object', properties: {} });
      expect(parse(exportTools([bare], 'gemini').text)[0].functionDeclarations[0].parameters).toBeUndefined();
    });

    it('leaves out an empty description', () => {
      const tool = newTool({ name: 'ping' });
      expect(parse(exportTools([tool], 'anthropic').text)[0].description).toBeUndefined();
    });

    it('writes nested objects, arrays and arrays of objects', () => {
      const tool = newTool({
        name: 'create_ticket',
        params: [
          newParam({ name: 'tags', type: 'array', itemType: 'string' }),
          newParam({
            name: 'assignee',
            type: 'object',
            children: [newParam({ name: 'name', required: true })],
          }),
          newParam({ name: 'steps', type: 'array', itemType: 'object', children: [newParam({ name: 'text', required: true })] }),
        ],
      });
      const schema = parse(exportTools([tool], 'anthropic').text)[0].input_schema;
      expect(schema.properties.tags).toEqual({ type: 'array', items: { type: 'string' } });
      expect(schema.properties.assignee).toEqual({ type: 'object', properties: { name: { type: 'string' } }, required: ['name'] });
      expect(schema.properties.steps.items).toEqual({ type: 'object', properties: { text: { type: 'string' } }, required: ['text'] });
    });

    it('types enum values and defaults for numbers, integers and booleans', () => {
      const tool = newTool({
        name: 't',
        params: [
          newParam({ name: 'n', type: 'number', enumText: '1, 2.5', defaultText: '2.5' }),
          newParam({ name: 'i', type: 'integer', defaultText: '3' }),
          newParam({ name: 'b', type: 'boolean', defaultText: 'true' }),
        ],
      });
      const props = parse(exportTools([tool], 'mcp').text).tools[0].inputSchema.properties;
      expect(props.n).toEqual({ type: 'number', enum: [1, 2.5], default: 2.5 });
      expect(props.i.default).toBe(3);
      expect(props.b.default).toBeTrue();
    });
  });

  describe('notes', () => {
    it('cleans a tool name and says so', () => {
      const { text, notes } = exportTools([newTool({ name: 'get weather!' })], 'mcp');
      expect(parse(text).tools[0].name).toBe('get_weather_');
      expect(notes[0]).toContain('changed to "get_weather_"');
    });

    it('leaves out unnamed tools and parameters, and duplicate parameter names', () => {
      const tool = newTool({ name: 't', params: [newParam({ name: '' }), newParam({ name: 'a' }), newParam({ name: 'a', type: 'number' })] });
      const { text, notes } = exportTools([newTool({}), tool], 'mcp');
      expect(Object.keys(parse(text).tools[0].inputSchema.properties)).toEqual(['a']);
      expect(parse(text).tools[0].inputSchema.properties.a.type).toBe('string');
      expect(notes).toContain('Tool 1 has no name and was left out.');
      expect(notes).toContain('t: parameter 1 has no name and was left out.');
      expect(notes).toContain('t: "a" appears twice. The second one was left out.');
    });

    it('drops values that do not fit their type', () => {
      const tool = newTool({
        name: 't',
        params: [
          newParam({ name: 'n', type: 'integer', enumText: '1, x, 2.5, 3', defaultText: 'abc' }),
          newParam({ name: 'b', type: 'boolean', defaultText: 'yes' }),
        ],
      });
      const { text, notes } = exportTools([tool], 'mcp');
      const props = parse(text).tools[0].inputSchema.properties;
      expect(props.n.enum).toEqual([1, 3]);
      expect(props.n.default).toBeUndefined();
      expect(props.b.default).toBeUndefined();
      expect(notes.length).toBe(4);
    });

    it('drops an enum on a non-string type for Gemini only', () => {
      const tool = newTool({ name: 't', params: [newParam({ name: 'n', type: 'integer', enumText: '1, 2' })] });
      const gemini = exportTools([tool], 'gemini');
      expect(parse(gemini.text)[0].functionDeclarations[0].parameters.properties.n.enum).toBeUndefined();
      expect(gemini.notes[0]).toContain('Gemini accepts a list of allowed values only for strings');
      expect(parse(exportTools([tool], 'mcp').text).tools[0].inputSchema.properties.n.enum).toEqual([1, 2]);
    });

    it('warns that a Gemini name must start with a letter or underscore', () => {
      const { notes } = exportTools([newTool({ name: '1st' })], 'gemini');
      expect(notes[0]).toContain('must start with a letter or an underscore');
      expect(exportTools([newTool({ name: '1st' })], 'openai').notes).toEqual([]);
    });

    it('returns no text when no tool has a name', () => {
      expect(exportTools([newTool({})], 'mcp').text).toBe('');
      expect(exportTools([], 'mcp').text).toBe('');
    });
  });

  describe('checkTools', () => {
    it('is quiet for a complete tool', () => {
      expect(checkTools([weather()])).toEqual([]);
    });

    it('reports a missing name, a missing description, a duplicate name and bare parameters', () => {
      const problems = checkTools([
        newTool({}),
        newTool({ name: 'a', params: [newParam({ name: 'x' }), newParam({ name: 'y', type: 'object', description: 'Y', children: [newParam({ name: 'z' })] })] }),
        newTool({ name: 'a', description: 'Again' }),
      ]);
      expect(problems).toContain('Tool 1 has no name.');
      expect(problems).toContain('"a" has no description. A model chooses a tool by its description, so write one.');
      expect(problems).toContain('More than one tool is named "a". Tool names must be unique.');
      expect(problems).toContain('2 parameters have no description. A short description helps the model fill in the value.');
    });
  });

  describe('editing helpers', () => {
    const tree = () => [newParam({ name: 'a' }), newParam({ name: 'o', type: 'object', children: [newParam({ name: 'inner' })] })];

    it('changes a nested parameter without touching the original', () => {
      const params = tree();
      const innerId = params[1].children[0].id;
      const next = updateParam(params, innerId, { name: 'changed', required: true });
      expect(next[1].children[0]).toEqual(jasmine.objectContaining({ name: 'changed', required: true }));
      expect(params[1].children[0].name).toBe('inner');
    });

    it('removes a parameter at any depth', () => {
      const params = tree();
      expect(removeParam(params, params[1].children[0].id)[1].children).toEqual([]);
      expect(removeParam(params, params[0].id).map(param => param.name)).toEqual(['o']);
    });

    it('appends at the top level or inside an object', () => {
      const params = tree();
      expect(appendParam(params, null, newParam({ name: 'b' })).map(param => param.name)).toEqual(['a', 'o', 'b']);
      expect(appendParam(params, params[1].id, newParam({ name: 'c' }))[1].children.map(param => param.name)).toEqual(['inner', 'c']);
    });

    it('knows which types have properties and allowed values', () => {
      expect(hasChildren(newParam({ type: 'object' }))).toBeTrue();
      expect(hasChildren(newParam({ type: 'array', itemType: 'object' }))).toBeTrue();
      expect(hasChildren(newParam({ type: 'array', itemType: 'string' }))).toBeFalse();
      expect(takesEnum('string') && takesEnum('integer') && !takesEnum('boolean') && !takesEnum('object')).toBeTrue();
    });
  });

  it('builds an example that exports for every provider without notes', () => {
    for (const target of ['mcp', 'openai', 'anthropic', 'gemini'] as const) {
      const result = exportTools(exampleTools(), target);
      expect(result.text).not.toBe('');
      expect(result.notes).withContext(target).toEqual([]);
    }
  });
});
