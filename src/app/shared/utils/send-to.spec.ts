import type { Detection } from './detect-input';
import { sendTargets } from './send-to';
import { toolIds } from './tool-nav';

const detection = (path: string, extra: Partial<Detection> = {}): Detection => ({
  kind: 'json', path, labelKey: `TEXT.TOOL.${path.split('/')[2]}`, confidence: 'high', ...extra,
});

describe('sendTargets', () => {
  it('puts the tools the output fits first, then every other Text and JSON tool', () => {
    const { fits, others } = sendTargets([detection('/json/format')], '/text/base64');
    expect(fits.map(item => item.path)).toEqual(['/json/format']);
    expect(others.map(item => item.path)).not.toContain('/json/format');
    // Every Text and JSON tool, except the one the output came from and the UUID generator.
    const everyTool = toolIds('text').length + toolIds('json').length;
    expect(fits.length + others.length).toBe(everyTool - 2);
  });

  it('never lists the tool the output came from, nor the UUID generator', () => {
    const { fits, others } = sendTargets([detection('/text/base64'), detection('/json/format')], '/text/base64');
    const paths = [...fits, ...others].map(item => item.path);
    expect(paths).not.toContain('/text/base64');
    expect(paths).not.toContain('/text/uuid');
    expect(fits.map(item => item.path)).toEqual(['/json/format']);
  });

  it('lists each tool once, in menu order, with its section', () => {
    const { others } = sendTargets([], '/text/separator');
    const paths = others.map(item => item.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths[0]).toBe('/text/lines');
    expect(paths.indexOf('/text/jwt')).toBeLessThan(paths.indexOf('/json/format'));
    expect(others.find(item => item.path === '/json/yaml')).toEqual({ path: '/json/yaml', labelKey: 'TEXT.TOOL.yaml', base: 'json' });
  });

  it('carries the decode direction, the cleaned text and the address parameters of a detection', () => {
    const { fits } = sendTargets([
      detection('/text/base64', { kind: 'base64', direction: 'decode' }),
      detection('/text/jwt', { kind: 'jwt', text: 'token' }),
      detection('/colors/inspector', { kind: 'color', labelKey: 'SEARCH.DEST.INSPECTOR', queryParams: { c: '#fff' } }),
    ], '/text/url');
    expect(fits.map(item => [item.path, item.direction, item.text, item.queryParams])).toEqual([
      ['/text/base64', 'decode', undefined, undefined],
      ['/text/jwt', undefined, 'token', undefined],
      ['/colors/inspector', undefined, undefined, { c: '#fff' }],
    ]);
  });

  it('only offers other tools when nothing fits', () => {
    const { fits, others } = sendTargets([], '/json/format');
    expect(fits).toEqual([]);
    expect(others.length).toBeGreaterThan(15);
    expect(others.some(item => item.path === '/text/base64')).toBeTrue();
  });
});
