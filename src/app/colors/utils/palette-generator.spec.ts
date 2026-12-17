import { parse, converter } from 'culori';
import { hexToRgb, relativeLuminance } from './color-utils';
import {
  ANDROID_XML, buildScale, CSS_VARIABLES, decodeScheme, DESIGN_TOKENS, encodeScheme, FLUTTER_DART, generateScheme, GeneratedScheme, SCALE_STEPS
} from './palette-generator';

const toOklch = converter('oklch');

/** Repeats a sequence of values, so random draws are predictable in tests. */
function sequence(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('palette generator', () => {
  const draws = [0.25, 0.5, 0.75, 0.1, 0.9, 0.3, 0.6];
  const scheme: GeneratedScheme = generateScheme(sequence(...draws));
  const family = (name: string) => scheme.families.find(scale => scale.name === name);
  const shadeOf = (name: string, step: number) => family(name)?.shades.find(shade => shade.step === step)?.hex;

  it('creates brand and semantic families with every step', () => {
    expect(scheme.families.map(scale => scale.name)).toEqual([
      'Primary', 'Secondary', 'Accent', 'Success', 'Warning', 'Error', 'Info', 'Neutral'
    ]);
    for (const scale of scheme.families) {
      expect(scale.shades.map(shade => shade.step)).toEqual([...SCALE_STEPS]);
      for (const shade of scale.shades) {
        expect(shade.hex).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });

  it('adds surface, text and on-color role tokens', () => {
    const names = scheme.roles.map(role => role.name);
    expect(names).toEqual(jasmine.arrayContaining(['background', 'surface', 'border', 'text-primary', 'text-secondary', 'text-disabled']));
    expect(names).toEqual(jasmine.arrayContaining(['on-primary', 'on-error', 'on-neutral']));
    for (const role of scheme.roles) {
      expect(role.hex).toMatch(/^#[0-9A-F]{6}$/);
    }
    expect(scheme.roles.find(role => role.name === 'background')?.hex).toBe(shadeOf('Neutral', 50) as string);
    expect(scheme.roles.find(role => role.name === 'on-primary')?.hex).toMatch(/^#(FFFFFF|000000)$/);
  });

  it('is deterministic for the same random source', () => {
    expect(generateScheme(sequence(...draws))).toEqual(scheme);
  });

  it('gets lighter toward 50 and darker toward 900', () => {
    const luminance = buildScale('Test', 200, 0.15).shades.map(shade => relativeLuminance(hexToRgb(shade.hex) as [number, number, number]));
    for (let i = 1; i < luminance.length; i++) {
      expect(luminance[i]).toBeLessThan(luminance[i - 1]);
    }
  });

  it('exports Android colors.xml with shades and roles', () => {
    const xml = ANDROID_XML.text(scheme);
    expect(xml).toContain('<?xml version="1.0" encoding="utf-8"?>');
    expect(xml.match(/<color name="/g)?.length).toBe(8 * 10 + scheme.roles.length);
    expect(xml).toContain(`<color name="error_500">${shadeOf('Error', 500)}</color>`);
    expect(xml).toContain('<color name="text_primary">');
  });

  it('exports Flutter MaterialColor and role constants', () => {
    const dart = FLUTTER_DART.text(scheme);
    expect(dart).toContain("import 'package:flutter/material.dart';");
    expect(dart).toContain('abstract final class AppColors {');
    expect(dart).toContain(`static const MaterialColor primary = MaterialColor(0xFF${(shadeOf('Primary', 500) as string).slice(1)}, <int, Color>{`);
    expect(dart).toContain(`    900: Color(0xFF${(shadeOf('Accent', 900) as string).slice(1)}),`);
    expect(dart).toContain('static const MaterialColor warning');
    expect(dart).toContain('static const Color textPrimary = Color(0xFF');
  });

  it('exports CSS custom properties for shades and roles', () => {
    const css = CSS_VARIABLES.text(scheme);
    expect(css.startsWith(':root {')).toBeTrue();
    expect(css).toContain(`  --color-accent-900: ${shadeOf('Accent', 900)};`);
    expect(css).toContain(`  --color-surface: ${scheme.roles.find(role => role.name === 'surface')?.hex};`);
  });

  it('exports design tokens as JSON with $value and $type, plus roles', () => {
    const tokens = JSON.parse(DESIGN_TOKENS.text(scheme));
    expect(tokens['error']['500']).toEqual({ $value: shadeOf('Error', 500), $type: 'color' });
    expect(tokens['roles']['background']).toEqual({ $value: shadeOf('Neutral', 50), $type: 'color' });
    expect(Object.keys(tokens).slice(0, 8)).toEqual(['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'info', 'neutral']);
  });

  it('round-trips through the URL text', () => {
    const encoded = encodeScheme(scheme);
    expect(encoded.length).toBe(8 * 60 + 7);
    expect(decodeScheme(encoded)).toEqual(scheme);
  });

  it('rejects malformed URL text', () => {
    expect(decodeScheme(null)).toBeNull();
    expect(decodeScheme('')).toBeNull();
    expect(decodeScheme('ABC')).toBeNull();
    expect(decodeScheme(encodeScheme(scheme).replace(/^[0-9A-F]{6}/, 'ZZZZZZ'))).toBeNull();
  });

  it('uses the picked color as the primary hue', () => {
    const picked = generateScheme(sequence(...draws), '#3340FF');
    const primary = picked.families[0].shades.find(shade => shade.step === 500)?.hex;
    expect(primary).toBeDefined();
    const pickedHue = toOklch(parse('#3340FF')).h as number;
    const primaryHue = toOklch(parse(primary as string)).h as number;
    expect(Math.abs(pickedHue - primaryHue)).toBeLessThan(8);
  });
});
