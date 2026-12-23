import { isToolBase, toolIds, toolNavGroups, TOOL_MENUS } from './tool-nav';
import { toolPageDescription, toolPageTitle } from './tool-pages';

describe('tool navigation', () => {
  it('lists every tool of a section once, in menu order', () => {
    const text = toolIds('text');
    expect(text.length).toBe(15);
    expect(text).not.toContain('tokens');
    expect(new Set(text).size).toBe(text.length);
    expect(toolIds('ai')).toEqual(['prompt', 'structured', 'mcp', 'tokens', 'context', 'window', 'chunks']);
    expect(toolIds('frontend')).toEqual(['shadow', 'radius', 'gradient', 'grid', 'flex', 'fluid', 'units', 'viewport', 'aspect', 'svg', 'image']);
    expect(toolIds('devops')).toEqual(['cidr', 'docker', 'env', 'http']);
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
    expect(isToolBase('ai')).toBeTrue();
    expect(isToolBase('frontend')).toBeTrue();
    expect(isToolBase('devops')).toBeTrue();
    expect(isToolBase('icons')).toBeFalse();
  });

  it('lists the AI tools under an expandable parent, in two captions, with their own pages', () => {
    expect(TOOL_MENUS['ai'].map(group => group.labelKey)).toEqual(['TEXT.GROUP.AI_BUILD', 'TEXT.GROUP.AI_MEASURE']);
    expect(TOOL_MENUS['ai'].map(group => group.tools.map(tool => tool.id))).toEqual([['prompt', 'structured', 'mcp'], ['tokens', 'context', 'window', 'chunks']]);
    expect(TOOL_MENUS['ai'].flatMap(group => group.tools.map(tool => tool.link))).toEqual(['/ai/prompt', '/ai/structured', '/ai/mcp', '/ai/tokens', '/ai/context', '/ai/window', '/ai/chunks']);
  });

  it('lists the Frontend tools under an expandable parent, with their own pages', () => {
    expect(TOOL_MENUS['frontend'].flatMap(group => group.tools.map(tool => tool.link))).toEqual(['/frontend/shadow', '/frontend/radius', '/frontend/gradient', '/frontend/grid', '/frontend/flex', '/frontend/fluid', '/frontend/units', '/frontend/viewport', '/frontend/aspect', '/frontend/svg', '/frontend/image']);
  });

  it('lists the DevOps tools under an expandable parent, with their own pages', () => {
    expect(TOOL_MENUS['devops'].flatMap(group => group.tools.map(tool => tool.link))).toEqual(['/devops/cidr', '/devops/docker', '/devops/env', '/devops/http']);
  });
  it('has a title and description for every tool', () => {
    const route = (tool: string | null) => ({ paramMap: { get: () => tool } }) as never;
    for (const base of ['text', 'json', 'ai', 'frontend', 'devops'] as const) {
      for (const id of toolIds(base)) {
        const title = (toolPageTitle(base) as (r: never) => string)(route(id));
        const description = (toolPageDescription(base) as (r: never) => string)(route(id));
        expect(title).not.toMatch(/^(Text|JSON|Frontend|DevOps) tools$/);
        expect(description.length).toBeGreaterThan(40);
      }
    }
    expect((toolPageTitle('json') as (r: never) => string)(route('nope'))).toBe('JSON tools');
  });
});
