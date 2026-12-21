import { colorsNamed, converter, differenceCiede2000, formatHex, nearest, parse, type Color } from 'culori';
import { contrastRatio, hexToRgb, rgbToCmyk, type Rgb } from './color-utils';

const toRgb = converter('rgb');
const toHsl = converter('hsl');
const toOklch = converter('oklch');

export interface ParsedColor {
  /** Uppercase `#RRGGBB`. Alpha is ignored. */
  hex: string;
  rgb: Rgb;
}

/** Parses hex (with or without `#`), rgb(), hsl(), oklch(), CSS names and other CSS color syntaxes. */
export function parseColor(input: string): ParsedColor | null {
  const text = (input ?? '').trim();
  if (!text) {
    return null;
  }
  const candidate = /^[0-9a-f]{3,8}$/i.test(text) ? `#${text}` : text;
  const color = parse(candidate);
  const rgb = color ? toRgb(color) : undefined;
  if (!rgb) {
    return null;
  }
  const hex = formatHex(clamp(rgb)).toUpperCase();
  const tuple = hexToRgb(hex);
  return tuple ? { hex, rgb: tuple } : null;
}

function clamp(color: { r: number; g: number; b: number; mode: 'rgb' }) {
  const limit = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
  return { ...color, r: limit(color.r), g: limit(color.g), b: limit(color.b) };
}

export interface ColorFormat {
  label: string;
  value: string;
}

/** Every format a developer is likely to paste, for one color. */
export function colorFormats(hex: string): ColorFormat[] {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return [];
  }
  const [r, g, b] = rgb;
  const upper = hex.toUpperCase();
  const bare = upper.slice(1);
  const hsl = toHsl(parse(upper) as Color);
  const oklch = toOklch(parse(upper) as Color);
  const [fr, fg, fb] = rgb.map(v => (v / 255).toFixed(3));
  const cmyk = rgbToCmyk(rgb).map(v => Math.round(v * 100)).join(', ');
  return [
    { label: 'HEX', value: upper },
    { label: 'RGB', value: `rgb(${r}, ${g}, ${b})` },
    { label: 'HSL', value: `hsl(${Math.round(hsl.h ?? 0)}, ${Math.round((hsl.s ?? 0) * 100)}%, ${Math.round((hsl.l ?? 0) * 100)}%)` },
    { label: 'OKLCH', value: `oklch(${(oklch.l * 100).toFixed(1)}% ${oklch.c.toFixed(3)} ${(oklch.h ?? 0).toFixed(1)})` },
    { label: 'CMYK (%)', value: cmyk },
    { label: 'CSS variable', value: `--color: ${upper};` },
    { label: 'Tailwind', value: `bg-[${upper}] text-[${upper}]` },
    { label: 'Swift UIColor', value: `UIColor(red: ${fr}, green: ${fg}, blue: ${fb}, alpha: 1.0)` },
    { label: 'Android XML', value: `<color name="color">${upper}</color>` },
    { label: 'Compose', value: `Color(0xFF${bare})` }
  ];
}

const namedCandidates = Object.keys(colorsNamed).map(name => ({ name, color: parse(name) as Color }));
const nearestNamed = nearest(namedCandidates.map(entry => entry.color), differenceCiede2000());

/** CSS color name closest to the given color by CIEDE2000. */
export function nearestCssName(hex: string): { name: string; hex: string; exact: boolean } | null {
  const target = parse(hex);
  if (!target) {
    return null;
  }
  const match = nearestNamed(target, 1)[0];
  const entry = namedCandidates.find(candidate => candidate.color === match);
  if (!entry) {
    return null;
  }
  const matchHex = formatHex(match).toUpperCase();
  return { name: entry.name, hex: matchHex, exact: matchHex === hex.toUpperCase() };
}

export interface PaletteShade {
  name: string;
  weight: number;
  hex: string;
}

/** Closest shade from a list (for example the Material palette), by CIEDE2000. */
export function nearestShade(hex: string, shades: readonly PaletteShade[]): PaletteShade | null {
  const target = parse(hex);
  if (!target || shades.length === 0) {
    return null;
  }
  const candidates = shades.map(shade => ({ shade, color: parse(shade.hex) as Color }));
  const match = nearest(candidates.map(candidate => candidate.color), differenceCiede2000())(target, 1)[0];
  return candidates.find(candidate => candidate.color === match)?.shade ?? null;
}

const AA_NORMAL = 4.5;

/**
 * Moves `fg` along OKLCH lightness (keeping hue and chroma) to the nearest color that reaches `target`
 * contrast against `bg`. Returns null when it already passes or no lightness works.
 */
export function suggestForeground(fgHex: string, bgHex: string, target = AA_NORMAL): string | null {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  const start = toOklch(parse(fgHex) as Color);
  if (!fg || !bg || contrastRatio(fg, bg) >= target) {
    return null;
  }
  const bgIsLight = contrastRatio(bg, [255, 255, 255]) < contrastRatio(bg, [0, 0, 0]);
  const goal = bgIsLight ? 0 : 1;
  const at = (l: number): string => {
    const candidate = toRgb({ mode: 'oklch', l, c: start.c, h: start.h });
    return formatHex(clamp(candidate)).toUpperCase();
  };
  const passes = (hex: string) => contrastRatio(hexToRgb(hex) as Rgb, bg) >= target;
  if (!passes(at(goal))) {
    return null;
  }
  let near = start.l;
  let far = goal;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (passes(at(mid))) {
      far = mid;
    } else {
      near = mid;
    }
  }
  return at(far);
}

/**
 * The color in pasted text, as `#RRGGBB`, or null when the text is not a color. The hex field only accepts hex while
 * typing, so a paste of `rgb(...)`, `hsl(...)`, `oklch(...)` or a CSS name is converted here instead of being mangled.
 */
export function pastedColor(event: ClipboardEvent): string | null {
  const text = event.clipboardData?.getData('text') ?? '';
  return text.trim() ? (parseColor(text)?.hex ?? null) : null;
}
