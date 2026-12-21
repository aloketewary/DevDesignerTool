import { buildExportFormats, componentName, IconExportOptions, parseSvg } from './icon-export';

const DEFAULTS: IconExportOptions = { size: 24, color: null };

const MATERIAL = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>';
const LUCIDE = '<!-- @license lucide-static - ISC --> <svg class="lucide" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" > <rect width="18" height="18" x="3" y="3" rx="2" /> <circle cx="12" cy="12" r="4"/> <line x1="1" y1="2" x2="3" y2="4"/> </svg>';
const FA = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" fill="currentColor"><!--! Font Awesome --><path fill-rule="evenodd" d="M0 0h384v512H0z"/></svg>';
const TRANSFORMED = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><rect width="4" height="12" rx="1" transform="matrix(1 0 0 -1 6 15)"/></svg>';

function byId(svg: string, options = DEFAULTS, identifier = 'home') {
  return Object.fromEntries(buildExportFormats(svg, identifier, options).map(format => [format.id, format.value]));
}

describe('icon-export', () => {
  describe('parseSvg', () => {
    it('reads nested nodes and ignores comments', () => {
      const root = parseSvg(LUCIDE)!;
      expect(root.tag).toBe('svg');
      expect(root.children.map(child => child.tag)).toEqual(['rect', 'circle', 'line']);
    });

    it('rejects unsupported tags and unbalanced markup', () => {
      expect(parseSvg('<svg viewBox="0 0 1 1"><title>x</title></svg>')).toBeNull();
      expect(parseSvg('<svg viewBox="0 0 1 1"><g></svg>')).toBeNull();
      expect(parseSvg('<path d="M0 0"/>')).toBeNull();
    });
  });

  describe('componentName', () => {
    it('builds a PascalCase name ending in Icon', () => {
      expect(componentName('arrow_back')).toBe('ArrowBackIcon');
      expect(componentName('equal-square')).toBe('EqualSquareIcon');
      expect(componentName('3d_rotation')).toBe('Icon3dRotationIcon');
      expect(componentName('')).toBe('Icon');
    });
  });

  describe('React', () => {
    it('writes a typed component with currentColor, size and prop spread', () => {
      const react = byId(MATERIAL)['react'];
      expect(react).toContain("import type { SVGProps } from 'react';");
      expect(react).toContain('export function HomeIcon(props: SVGProps<SVGSVGElement>)');
      expect(react).toContain('width={24}');
      expect(react).toContain('height={24}');
      expect(react).toContain('fill="currentColor"');
      expect(react).toContain('{...props}');
      expect(react).toContain('<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />');
    });

    it('camel-cases attributes and drops class', () => {
      const react = byId(LUCIDE)['react'];
      expect(react).toContain('strokeWidth="2"');
      expect(react).toContain('strokeLinecap="round"');
      expect(react).not.toContain('class');
      expect(react).not.toContain('stroke-width');
    });

    it('scales non-square icons to the longest side', () => {
      const react = byId(FA, { size: 32, color: null })['react'];
      expect(react).toContain('width={24}');
      expect(react).toContain('height={32}');
    });

    it('applies a fixed color in place of currentColor', () => {
      const react = byId(LUCIDE, { size: 24, color: '#ff0000' })['react'];
      expect(react).toContain('stroke="#ff0000"');
      expect(react).not.toContain('currentColor');
    });
  });

  describe('Android vector drawable', () => {
    it('maps a filled path to fillColor', () => {
      const xml = byId(MATERIAL)['android'];
      expect(xml).toContain('android:width="24dp"');
      expect(xml).toContain('android:viewportWidth="24"');
      expect(xml).toContain('android:fillColor="#000000"');
      expect(xml).toContain('android:pathData="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"');
    });

    it('converts shapes and inherits stroke attributes', () => {
      const xml = byId(LUCIDE, { size: 24, color: '#112233' })['android'];
      expect(xml.match(/<path/g)?.length).toBe(3);
      expect(xml).toContain('android:strokeColor="#112233"');
      expect(xml).toContain('android:strokeWidth="2"');
      expect(xml).toContain('android:strokeLineCap="round"');
      expect(xml).toContain('android:strokeLineJoin="round"');
      expect(xml).not.toContain('android:fillColor');
      expect(xml).toContain('android:pathData="M8,12a4,4 0 1,0 8,0a4,4 0 1,0 -8,0z"');
      expect(xml).toContain('android:pathData="M1,2L3,4"');
    });

    it('rounds rect corners with arcs', () => {
      const xml = byId(LUCIDE)['android'];
      expect(xml).toContain('M5,3h14a2,2 0 0,1 2,2v14a2,2 0 0,1 -2,2h-14a2,2 0 0,1 -2,-2v-14a2,2 0 0,1 2,-2z');
    });

    it('keeps even-odd fill and non-square viewports', () => {
      const xml = byId(FA, { size: 24, color: null })['android'];
      expect(xml).toContain('android:fillType="evenOdd"');
      expect(xml).toContain('android:viewportWidth="384"');
      expect(xml).toContain('android:viewportHeight="512"');
      expect(xml).toContain('android:width="18dp"');
      expect(xml).toContain('android:height="24dp"');
    });

    it('is omitted when a transform cannot be translated', () => {
      const ids = buildExportFormats(TRANSFORMED, 'align-top', DEFAULTS).map(format => format.id);
      expect(ids).toEqual(['react', 'flutter']);
    });
  });

  describe('Flutter', () => {
    it('embeds a compact SVG string with size', () => {
      const dart = byId(MATERIAL)['flutter'];
      expect(dart).toContain("import 'package:flutter_svg/flutter_svg.dart';");
      expect(dart).toContain("r'''<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\"");
      expect(dart).toContain('width: 24,');
      expect(dart).not.toContain('colorFilter');
    });

    it('tints with a color filter when a color is chosen', () => {
      const dart = byId(MATERIAL, { size: 24, color: '#ff8800' })['flutter'];
      expect(dart).toContain('colorFilter: const ColorFilter.mode(Color(0xFFFF8800), BlendMode.srcIn),');
    });
  });

  it('returns nothing for markup it cannot parse', () => {
    expect(buildExportFormats('<svg>', 'x', DEFAULTS)).toEqual([]);
  });
});
