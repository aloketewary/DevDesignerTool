import type { GeneratedScheme } from './palette-generator';

export type ThemeMode = 'light' | 'dark';

const BRAND_FAMILIES = ['Primary', 'Secondary', 'Accent', 'Success', 'Warning', 'Error', 'Info'];

/**
 * CSS custom properties for a generated scheme. Every shade becomes `--c-<family>-<step>` (for example
 * `--c-primary-500`), and the 500 shade also gets the short name `--c-primary`. Every role becomes
 * `--c-<role>` (for example `--c-text-primary`). Dark mode swaps surfaces, text and tints.
 */
export function themeVariables(scheme: GeneratedScheme, mode: ThemeMode = 'light'): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const scale of scheme.families) {
    const family = scale.name.trim().toLowerCase();
    for (const shade of scale.shades) {
      vars[`--c-${family}-${shade.step}`] = shade.hex;
      if (shade.step === 500) {
        vars[`--c-${family}`] = shade.hex;
      }
    }
  }
  for (const role of scheme.roles) {
    vars[`--c-${role.name}`] = role.hex;
  }
  return mode === 'dark' ? { ...vars, ...darkOverrides(scheme) } : vars;
}

/** Inline `style` text, for example `--c-primary: #3340FF; ...`. Values are hex only, so the text is safe to bind. */
export function themeStyle(scheme: GeneratedScheme, mode: ThemeMode = 'light'): string {
  return Object.entries(themeVariables(scheme, mode)).map(([name, value]) => `${name}: ${value}`).join('; ');
}

/**
 * Dark values as hex, so the variables never refer to each other. Surfaces come from the neutral
 * scale in reverse. Tints (50/100 and 800/900) swap places within each brand family.
 */
function darkOverrides(scheme: GeneratedScheme): Record<string, string> {
  const shade = (family: string, step: number) =>
    scheme.families.find(scale => scale.name === family)?.shades.find(item => item.step === step)?.hex;
  const out: Record<string, string> = {};
  const set = (name: string, hex: string | undefined) => {
    if (hex) {
      out[name] = hex;
    }
  };

  set('--c-background', shade('Neutral', 900));
  set('--c-surface', shade('Neutral', 800));
  set('--c-border', shade('Neutral', 700));
  set('--c-text-primary', shade('Neutral', 50));
  set('--c-text-secondary', shade('Neutral', 300));
  set('--c-text-disabled', shade('Neutral', 500));
  set('--c-neutral-100', shade('Neutral', 800));

  for (const family of BRAND_FAMILIES) {
    const key = family.toLowerCase();
    set(`--c-${key}-50`, shade(family, 900));
    set(`--c-${key}-100`, shade(family, 900));
    set(`--c-${key}-800`, shade(family, 100));
    set(`--c-${key}-900`, shade(family, 100));
  }
  return out;
}
