import { isToolBase, toolIds, toolNavGroups } from './tool-nav';
import { toolPageDescription, toolPageTitle } from './tool-pages';

describe('tool navigation', () => {
  it('lists every tool of a section once, in menu order', () => {
    const text = toolIds('text');
    expect(text.length).toBe(16);
    expect(new Set(text).size).toBe(text.length);
    expect(toolIds('json')).toEqual(['format', 'compare', 'schema', 'openapi', 'yaml', 'code', 'mock']);
  });

  it('links each tool to its own page and gives it an icon', () => {
    const groups = toolNavGroups('json');
    const tools = groups.flatMap(group => group.tools);
    expect(tools.find(tool => tool.id === 'yaml')?.link).toBe('/json/yaml');
    expect(tools.every(tool => tool.icon.startsWith('@tui.') && tool.labelKey === `TEXT.TOOL.${tool.id}`)).toBeTrue();
  });

  it('can keep a subset and drops groups left empty', () => {
    const groups = toolNavGroups('text', ['uuid']);
    expect(groups.length).toBe(1);
    expect(groups[0].tools.map(tool => tool.id)).toEqual(['uuid']);
  });

  it('recognises the two tool sections', () => {
    expect(isToolBase('json')).toBeTrue();
    expect(isToolBase('icons')).toBeFalse();
  });

  it('has a title and description for every tool', () => {
    const route = (tool: string | null) => ({ paramMap: { get: () => tool } }) as never;
    for (const base of ['text', 'json'] as const) {
      for (const id of toolIds(base)) {
        const title = (toolPageTitle(base) as (r: never) => string)(route(id));
        const description = (toolPageDescription(base) as (r: never) => string)(route(id));
        expect(title).not.toMatch(/^(Text|JSON) tools$/);
        expect(description.length).toBeGreaterThan(40);
      }
    }
    expect((toolPageTitle('json') as (r: never) => string)(route('nope'))).toBe('JSON tools');
  });
});
