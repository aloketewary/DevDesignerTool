import { clampChroma, converter, formatHex, parse, type Oklch } from 'culori';
import { hexToRgb, needsLightText } from './color-utils';

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
export type ScaleStep = (typeof SCALE_STEPS)[number];

/** OKLCH lightness for each step, light to dark. */
const LIGHTNESS: Record<ScaleStep, number> = {
  50: 0.98, 100: 0.95, 200: 0.9, 300: 0.83, 400: 0.74, 500: 0.65, 600: 0.56, 700: 0.47, 800: 0.38, 900: 0.3
};

/** Share of the family chroma used at each step, so tints stay soft and shades stay rich. */
const CHROMA_FACTOR: Record<ScaleStep, number> = {
  50: 0.25, 100: 0.4, 200: 0.6, 300: 0.8, 400: 0.92, 500: 1, 600: 1, 700: 0.95, 800: 0.85, 900: 0.7
};

export interface ScaleShade {
  step: ScaleStep;
  /** Uppercase `#RRGGBB`. */
  hex: string;
}

export interface GeneratedScale {
  /** Family name, for example `Primary`. */
  name: string;
  shades: ScaleShade[];
}

/** A named alias for one color, such as `background` or `text-primary`. Names are kebab-case. */
export interface RoleToken {
  name: string;
  /** Uppercase `#RRGGBB`. */
  hex: string;
}

export interface GeneratedScheme {
  /** Brand families first, then the semantic families (success, warning, error, info, neutral). */
  families: GeneratedScale[];
  roles: RoleToken[];
}

export type RandomSource = () => number;

/** Family order used by every export and by the shared palette URL. */
export const FAMILY_NAMES = ['Primary', 'Secondary', 'Accent', 'Success', 'Warning', 'Error', 'Info', 'Neutral'] as const;

const toOklch = converter('oklch');

/**
 * Random scheme. Primary takes a random hue, Secondary sits next to it, and Accent sits near the
 * opposite hue. Success, Warning, Error and Info keep their meaning (green, amber, red, blue) with a
 * small random shift. Neutral reuses the primary hue at very low chroma. `random` returns [0, 1).
 */
export function generateScheme(random: RandomSource = Math.random, primaryHex?: string): GeneratedScheme {
  const between = (min: number, max: number) => min + random() * (max - min);
  const base = primaryHex ? toOklch(parse(primaryHex)) : undefined;
  const hue = base?.h ?? between(0, 360);
  const primaryChroma = base?.c !== undefined ? Math.min(0.25, Math.max(0.08, base.c)) : between(0.13, 0.2);
  const families = [
    buildScale('Primary', hue, primaryChroma),
    buildScale('Secondary', hue + between(40, 80), between(0.05, 0.1)),
    buildScale('Accent', hue + between(150, 210), between(0.14, 0.2)),
    buildScale('Success', between(140, 155), between(0.12, 0.16)),
    buildScale('Warning', between(72, 88), between(0.14, 0.17)),
    buildScale('Error', between(20, 32), between(0.16, 0.2)),
    buildScale('Info', between(240, 255), between(0.12, 0.16)),
    buildScale('Neutral', hue, between(0.005, 0.02))
  ];
  return { families, roles: buildRoles(families) };
}

const HEX_GROUP = /^[0-9A-F]{60}$/;

/**
 * Compact text for the `?p=` URL parameter: the 10 shades of each family as six hex digits, families
 * joined by `.`. Roles are not stored because they are derived from the shades.
 */
export function encodeScheme(scheme: GeneratedScheme): string {
  return scheme.families.map(scale => scale.shades.map(shade => shade.hex.slice(1)).join('')).join('.');
}

/** Reads a `?p=` value back into a scheme. Returns null when the text is missing or malformed. */
export function decodeScheme(value: string | null | undefined): GeneratedScheme | null {
  if (!value) {
    return null;
  }
  const groups = value.toUpperCase().split('.');
  if (groups.length !== FAMILY_NAMES.length || groups.some(group => !HEX_GROUP.test(group))) {
    return null;
  }
  const families: GeneratedScale[] = FAMILY_NAMES.map((name, i) => ({
    name,
    shades: SCALE_STEPS.map((step, j) => ({ step, hex: `#${groups[i].slice(j * 6, j * 6 + 6)}` }))
  }));
  return { families, roles: buildRoles(families) };
}

/** Builds the 10 steps of one family from an OKLCH hue and base chroma. */
export function buildScale(name: string, hue: number, chroma: number): GeneratedScale {
  const shades = SCALE_STEPS.map(step => ({
    step,
    hex: shadeHex(hue, chroma * CHROMA_FACTOR[step], LIGHTNESS[step])
  }));
  return { name, shades };
}

/**
 * Surface, text and border roles taken from the neutral scale, plus an `on-<family>` text color
 * for each family (white or black, whichever reads better on the 500 shade).
 */
export function buildRoles(families: GeneratedScale[]): RoleToken[] {
  const neutral = families.find(scale => scale.name === 'Neutral') ?? families[families.length - 1];
  const hexAt = (scale: GeneratedScale, step: ScaleStep) => scale.shades.find(shade => shade.step === step)?.hex ?? '#000000';
  const named = (name: string) => families.find(scale => scale.name === name) ?? families[0];
  const primary = named('Primary');
  const error = named('Error');
  const roles: RoleToken[] = [
    { name: 'background', hex: hexAt(neutral, 50) },
    { name: 'surface', hex: hexAt(neutral, 100) },
    { name: 'border', hex: hexAt(neutral, 200) },
    { name: 'text-disabled', hex: hexAt(neutral, 400) },
    { name: 'text-secondary', hex: hexAt(neutral, 700) },
    { name: 'text-primary', hex: hexAt(neutral, 900) },
    { name: 'primary-hover', hex: hexAt(primary, 600) },
    { name: 'primary-pressed', hex: hexAt(primary, 700) },
    { name: 'danger', hex: hexAt(error, 600) },
    { name: 'danger-hover', hex: hexAt(error, 700) }
  ];
  for (const scale of families) {
    const base = hexAt(scale, 500);
    const rgb = hexToRgb(base);
    roles.push({ name: `on-${kebab(scale.name)}`, hex: rgb && needsLightText(rgb) ? '#FFFFFF' : '#000000' });
  }
  return roles;
}

function shadeHex(hue: number, chroma: number, lightness: number): string {
  const color: Oklch = { mode: 'oklch', l: lightness, c: chroma, h: ((hue % 360) + 360) % 360 };
  return formatHex(clampChroma(color, 'oklch')).toUpperCase();
}

export type ExportFormat = 'android' | 'flutter' | 'css' | 'tokens';

export interface ExportFile {
  label: string;
  fileName: string;
  mimeType: string;
  text: (scheme: GeneratedScheme) => string;
}

const kebab = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');
const snake = (name: string) => kebab(name).replace(/-/g, '_');
const camel = (name: string) => kebab(name).replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const bare = (hex: string) => hex.replace('#', '');

/** Android `res/values/colors.xml`: `primary_500` for shades, `text_primary` for roles. */
export const ANDROID_XML: ExportFile = {
  label: 'Android XML',
  fileName: 'colors.xml',
  mimeType: 'application/xml',
  text: scheme => {
    const shades = scheme.families.flatMap(scale =>
      scale.shades.map(shade => `    <color name="${snake(scale.name)}_${shade.step}">${shade.hex}</color>`)
    );
    const roles = scheme.roles.map(role => `    <color name="${snake(role.name)}">${role.hex}</color>`);
    return ['<?xml version="1.0" encoding="utf-8"?>', '<resources>', ...shades, ...roles, '</resources>', ''].join('\n');
  }
};

/** Flutter: one `MaterialColor` per family and one `Color` per role. Use `AppColors.primary.shade500`. */
export const FLUTTER_DART: ExportFile = {
  label: 'Flutter Dart',
  fileName: 'app_colors.dart',
  mimeType: 'text/plain',
  text: scheme => {
    const families = scheme.families.map(scale => {
      const base = scale.shades.find(shade => shade.step === 500) ?? scale.shades[0];
      const swatch = scale.shades.map(shade => `    ${shade.step}: Color(0xFF${bare(shade.hex)}),`);
      return [
        `  static const MaterialColor ${camel(scale.name)} = MaterialColor(0xFF${bare(base.hex)}, <int, Color>{`,
        ...swatch,
        '  });'
      ].join('\n');
    });
    const roles = scheme.roles.map(role => `  static const Color ${camel(role.name)} = Color(0xFF${bare(role.hex)});`);
    return [
      "import 'package:flutter/material.dart';",
      '',
      '// Generated by Dev Designer Tool.',
      'abstract final class AppColors {',
      ...families.map((block, i) => (i === 0 ? block : `\n${block}`)),
      '',
      ...roles,
      '}',
      ''
    ].join('\n');
  }
};

/** CSS custom properties on `:root`: `--color-primary-500` for shades, `--color-text-primary` for roles. */
export const CSS_VARIABLES: ExportFile = {
  label: 'CSS variables',
  fileName: 'colors.css',
  mimeType: 'text/css',
  text: scheme => {
    const shades = scheme.families.flatMap(scale =>
      scale.shades.map(shade => `  --color-${kebab(scale.name)}-${shade.step}: ${shade.hex};`)
    );
    const roles = scheme.roles.map(role => `  --color-${role.name}: ${role.hex};`);
    return [':root {', ...shades, ...roles, '}', ''].join('\n');
  }
};

/** W3C design tokens (`$value` and `$type`): one group per family plus a `roles` group. */
export const DESIGN_TOKENS: ExportFile = {
  label: 'Design tokens (JSON)',
  fileName: 'colors.tokens.json',
  mimeType: 'application/json',
  text: scheme => {
    const token = (hex: string) => ({ $value: hex, $type: 'color' });
    const tokens: Record<string, unknown> = Object.fromEntries(scheme.families.map(scale => [
      kebab(scale.name),
      Object.fromEntries(scale.shades.map(shade => [String(shade.step), token(shade.hex)]))
    ]));
    tokens['roles'] = Object.fromEntries(scheme.roles.map(role => [role.name, token(role.hex)]));
    return `${JSON.stringify(tokens, null, 2)}\n`;
  }
};

export const EXPORT_FORMATS: Record<ExportFormat, ExportFile> = {
  android: ANDROID_XML,
  flutter: FLUTTER_DART,
  css: CSS_VARIABLES,
  tokens: DESIGN_TOKENS
};
