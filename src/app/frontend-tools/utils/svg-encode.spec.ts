import { componentName, ensureNamespace, svgToBase64Uri, svgToCssBackground, svgToDataUri, svgToJsx, textToBase64 } from './svg-encode';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#fc0" d="M0 0h24v24z"/></svg>';

describe('svg-encode', () => {
  it('adds the namespace only when it is missing', () => {
    expect(ensureNamespace('<svg viewBox="0 0 1 1"></svg>')).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>');
    expect(ensureNamespace(SVG)).toBe(SVG);
  });

  describe('svgToDataUri', () => {
    it('escapes only what a URL needs and swaps double quotes for single', () => {
      expect(svgToDataUri(SVG)).toBe(
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23fc0' d='M0 0h24v24z'/%3E%3C/svg%3E"
      );
    });

    it('escapes double quotes when the SVG already has single quotes', () => {
      expect(svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg"><text font-family="it's">a</text></svg>`)).toContain('font-family=%22it\'s%22');
    });

    it('escapes percent signs, braces and non-ASCII text, and joins lines', () => {
      const uri = svgToDataUri('<svg xmlns="http://www.w3.org/2000/svg">\n  <style>a{width:50%}</style>\n  <text>é</text></svg>');
      expect(uri).toContain('a%7Bwidth:50%25%7D');
      expect(uri).toContain('%C3%A9');
      expect(uri).not.toContain('\n');
    });

    it('survives a round trip through an image element', async () => {
      const image = new Image();
      const loaded = new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('The image did not load'));
      });
      image.src = svgToDataUri(`<svg width="20" height="10"><rect width="20" height="10" fill="#f00"/></svg>`);
      await loaded;
      expect(image.naturalWidth).toBe(20);
    });
  });

  it('writes Base64 of the UTF-8 text', () => {
    expect(textToBase64('é')).toBe('w6k=');
    expect(svgToBase64Uri(SVG)).toBe(`data:image/svg+xml;base64,${btoa(SVG)}`);
  });

  it('writes a CSS background', () => {
    expect(svgToCssBackground(SVG).startsWith('background-image: url("data:image/svg+xml,%3Csvg')).toBeTrue();
    expect(svgToCssBackground(SVG).endsWith('");')).toBeTrue();
    expect(svgToCssBackground(SVG).split('"').length).toBe(3);
  });

  describe('componentName', () => {
    it('makes a PascalCase name', () => {
      expect(componentName('my-icon')).toBe('MyIcon');
      expect(componentName('arrow right')).toBe('ArrowRight');
      expect(componentName('Logo')).toBe('Logo');
    });

    it('falls back when nothing usable is left', () => {
      expect(componentName('')).toBe('Icon');
      expect(componentName('---')).toBe('Icon');
      expect(componentName('3d')).toBe('Icon3d');
    });
  });

  describe('svgToJsx', () => {
    it('writes a component that spreads its props on the svg', () => {
      const jsx = svgToJsx(SVG, 'star', false)!;
      expect(jsx.startsWith('export default function Star(props) {\n  return (\n    <svg')).toBeTrue();
      expect(jsx).toContain('{...props}>');
      expect(jsx).toContain('<path fill="#fc0" d="M0 0h24v24z" />');
      expect(jsx.trimEnd().endsWith('  );\n}')).toBeTrue();
    });

    it('renames attributes and turns style into an object', () => {
      const jsx = svgToJsx(
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#a" class="x" stroke-width="2" aria-hidden="true" style="fill: red; stroke-linecap: round; --size: 4px"/></svg>',
        'Icon', false
      )!;
      expect(jsx).toContain('xmlnsXlink=');
      expect(jsx).toContain('xlinkHref="#a"');
      expect(jsx).toContain('className="x"');
      expect(jsx).toContain('strokeWidth="2"');
      expect(jsx).toContain('aria-hidden="true"');
      expect(jsx).toContain("style={{ fill: 'red', strokeLinecap: 'round', '--size': '4px' }}");
    });

    it('types the props for TypeScript', () => {
      const jsx = svgToJsx(SVG, 'Icon', true)!;
      expect(jsx.startsWith("import type { SVGProps } from 'react';")).toBeTrue();
      expect(jsx).toContain('function Icon(props: SVGProps<SVGSVGElement>)');
    });

    it('nests children and escapes braces in text', () => {
      const jsx = svgToJsx('<svg xmlns="http://www.w3.org/2000/svg"><g><text>a{b}</text></g></svg>', 'Icon', false)!;
      expect(jsx).toContain("a{'{'}b{'}'}");
      expect(jsx).toContain('      <text>');
    });

    it('puts a long tag on several lines', () => {
      const jsx = svgToJsx('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="currentColor"></svg>', 'Icon', false)!;
      expect(jsx).toContain('<svg\n      xmlns=');
    });

    it('returns null for text that is not an SVG', () => {
      expect(svgToJsx('<svg>', 'Icon', false)).toBeNull();
      expect(svgToJsx('<div xmlns="http://www.w3.org/1999/xhtml"/>', 'Icon', false)).toBeNull();
    });
  });
});
