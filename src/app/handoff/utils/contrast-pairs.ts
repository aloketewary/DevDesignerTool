import { contrastRatio, hexToRgb, wcagLevel } from '../../colors/utils/color-utils';
import { GeneratedScheme } from '../../colors/utils/palette-generator';

export interface ContrastPair {
  /** Role or color name of the text, for example `text-primary` or `on-primary`. */
  readonly foreground: string;
  /** Role or color name of the background, for example `background` or `primary-500`. */
  readonly background: string;
  readonly foregroundHex: string;
  readonly backgroundHex: string;
  readonly ratio: number;
  readonly level: 'AAA' | 'AA' | 'AA Large' | 'Fail';
  /** WCAG exempts inactive (disabled) text, so a low ratio is expected there. */
  readonly exempt: boolean;
}

const kebab = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, '-');

/**
 * Text and background pairs the sheet checks. Each pair uses roles from the scheme, so a palette
 * link always shows the same checks for the same colors.
 */
export function contrastPairs(scheme: GeneratedScheme): ContrastPair[] {
  const roleHex = new Map(scheme.roles.map(role => [role.name, role.hex]));
  const familyHex = new Map(scheme.families.map(scale => {
    const shade = scale.shades.find(item => item.step === 500) ?? scale.shades[0];
    return [kebab(scale.name), shade.hex] as const;
  }));

  const candidates: Array<{ foreground: string; background: string; foregroundHex?: string; backgroundHex?: string; exempt?: boolean }> = [
    { foreground: 'text-primary', background: 'background' },
    { foreground: 'text-primary', background: 'surface' },
    { foreground: 'text-secondary', background: 'background' },
    { foreground: 'text-secondary', background: 'surface' },
    { foreground: 'text-disabled', background: 'background', exempt: true },
    { foreground: 'danger', background: 'background' },
    ...[...familyHex.keys()].map(family => ({
      foreground: `on-${family}`,
      background: `${family}-500`,
      foregroundHex: roleHex.get(`on-${family}`),
      backgroundHex: familyHex.get(family),
    })),
  ];

  const pairs: ContrastPair[] = [];
  for (const candidate of candidates) {
    const fgHex = candidate.foregroundHex ?? roleHex.get(candidate.foreground);
    const bgHex = candidate.backgroundHex ?? roleHex.get(candidate.background);
    const fg = fgHex ? hexToRgb(fgHex) : null;
    const bg = bgHex ? hexToRgb(bgHex) : null;
    if (!fg || !bg || !fgHex || !bgHex) {
      continue;
    }
    const ratio = contrastRatio(fg, bg);
    pairs.push({
      foreground: candidate.foreground,
      background: candidate.background,
      foregroundHex: fgHex,
      backgroundHex: bgHex,
      ratio,
      level: wcagLevel(ratio),
      exempt: candidate.exempt ?? false,
    });
  }
  return pairs;
}
