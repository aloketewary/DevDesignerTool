import { CSS_VARIABLES, DESIGN_TOKENS, GeneratedScheme } from '../../colors/utils/palette-generator';
import { themeVariables } from '../../colors/utils/theme-vars';

/** The font the kit uses. Null means the kit falls back to system fonts. */
export interface KitFont {
  readonly family: string;
  readonly category: string;
  readonly variants: readonly string[];
  /** Where the family is served from. Missing means Google Fonts. */
  readonly source?: 'google' | 'fontsource' | 'fontshare';
  /** The family's id at its source, for example `open-sans`. Needed for Fontsource and Fontshare. */
  readonly slug?: string;
}

/** An icon the reader kept in the project. Only exportable ones become files. */
export interface KitIcon {
  readonly id: string;
  readonly name: string;
  readonly libraryName: string;
  readonly svg: string;
  readonly exportable: boolean;
}

export interface KitFile {
  /** Path inside the kit, for example `tokens/colors.css`. */
  readonly path: string;
  readonly text: string;
}

const kebab = (name: string): string => name.trim().toLowerCase().replace(/\s+/g, '-');

/** Upright weights offered by a family's variants, sorted. `regular` is 400. Italic variants are skipped. */
export function uprightWeights(variants: readonly string[]): number[] {
  const weights = new Set<number>();
  for (const variant of variants) {
    if (variant.includes('italic')) {
      continue;
    }
    weights.add(variant === 'regular' ? 400 : Number.parseInt(variant, 10));
  }
  const sorted = [...weights].filter(weight => Number.isFinite(weight)).sort((a, b) => a - b);
  return sorted.length ? sorted : [400];
}

/** Google Fonts CSS2 stylesheet URL for the family and weights, for example `Open+Sans:wght@400;700`. */
export function googleFontsUrl(family: string, weights: readonly number[]): string {
  const name = family.trim().replace(/\s+/g, '+');
  return `https://fonts.googleapis.com/css2?family=${name}:wght@${weights.join(';')}&display=swap`;
}

/** Fontsource stylesheet URL for one upright weight, for example `https://cdn.jsdelivr.net/npm/@fontsource/inter/400.css`. */
export function fontsourceUrl(slug: string, weight: number): string {
  return `https://cdn.jsdelivr.net/npm/@fontsource/${slug}/${weight}.css`;
}

/** Fontshare CSS URL for the family and weights, for example `?f[]=satoshi@400,700`. */
export function fontshareUrl(slug: string, weights: readonly number[]): string {
  return `https://api.fontshare.com/v2/css?f[]=${slug}@${weights.join(',')}&display=swap`;
}

/** Stylesheet URLs that load the font from its own source. A family without a slug falls back to Google Fonts. */
export function fontStylesheetUrls(font: KitFont): string[] {
  const weights = uprightWeights(font.variants);
  if (font.source === 'fontsource' && font.slug) {
    return weights.map(weight => fontsourceUrl(font.slug as string, weight));
  }
  if (font.source === 'fontshare' && font.slug) {
    return [fontshareUrl(font.slug, weights)];
  }
  return [googleFontsUrl(font.family, weights)];
}

const SOURCE_NAMES = { google: 'Google Fonts', fontsource: 'Fontsource (jsDelivr)', fontshare: 'Fontshare' } as const;

/** Name of the service the kit's font stylesheet loads from. */
export function fontSourceName(font: KitFont): string {
  return font.source && font.slug ? SOURCE_NAMES[font.source] : SOURCE_NAMES.google;
}

/**
 * `.dark-theme` block with only the variables whose dark value differs from light. Names match
 * `colors.css` (`--color-*`), so a dark class on any ancestor switches the whole kit.
 */
export function darkColorCss(scheme: GeneratedScheme): string {
  const light = themeVariables(scheme, 'light');
  const dark = themeVariables(scheme, 'dark');
  const lines = Object.keys(dark)
    .filter(name => dark[name] !== light[name])
    .map(name => `  ${name.replace(/^--c-/, '--color-')}: ${dark[name]};`);
  return ['.dark-theme {', ...lines, '}', ''].join('\n');
}

/** Generic family used after the chosen font in every font stack. */
function genericFallback(category: string): string {
  return category === 'serif' || category === 'monospace' ? category : 'sans-serif';
}

function fontStack(font: KitFont | null): string {
  return font ? `'${font.family}', ${genericFallback(font.category)}` : 'system-ui, sans-serif';
}

/** Tailwind CSS v3 config (`tailwind.config.js`). Every family becomes a color scale and every role a color. */
export function tailwindConfig(scheme: GeneratedScheme, font: KitFont | null, headingFont: KitFont | null = null): string {
  const scales = Object.fromEntries(scheme.families.map(scale => [
    kebab(scale.name),
    Object.fromEntries(scale.shades.map(shade => [String(shade.step), shade.hex])),
  ]));
  const roles = Object.fromEntries(scheme.roles.map(role => [role.name, role.hex]));
  const extend: Record<string, unknown> = { colors: { ...scales, ...roles } };
  if (font) {
    extend['fontFamily'] = { sans: [font.family, genericFallback(font.category)] };
  }
  if (headingFont) {
    extend['fontFamily'] = {
      ...(extend['fontFamily'] as object | undefined),
      heading: [headingFont.family, genericFallback(headingFont.category)]
    };
  }
  const config = { theme: { extend } };
  return [
    '/** Generated by Dev Designer Tool. Tailwind CSS v3. Use `bg-primary-500`, `text-text-primary`, and so on. */',
    `module.exports = ${JSON.stringify(config, null, 2)};`,
    '',
  ].join('\n');
}

/**
 * Stylesheet that loads the fonts and sets the base typeface through a CSS variable. With a heading font it
 * also sets `--font-family-heading` and applies it to `h1` to `h6`.
 */
export function typographyCss(font: KitFont | null, headingFont: KitFont | null = null): string {
  const lines: string[] = [];
  const urls = [font, headingFont].flatMap(item => (item ? fontStylesheetUrls(item) : []));
  if (urls.length) {
    lines.push(...[...new Set(urls)].map(url => `@import url('${url}');`), '');
  }
  lines.push(':root {', `  --font-family-base: ${fontStack(font)};`);
  if (headingFont) {
    lines.push(`  --font-family-heading: ${fontStack(headingFont)};`);
  }
  lines.push('}', '', 'body {', '  font-family: var(--font-family-base);', '}', '');
  if (headingFont) {
    lines.push('h1, h2, h3, h4, h5, h6 {', '  font-family: var(--font-family-heading);', '}', '');
  }
  return lines.join('\n');
}

/** README that explains each file and how to wire it into a project. */
export function kitReadme(scheme: GeneratedScheme, font: KitFont | null, headingFont: KitFont | null = null, icons: readonly KitIcon[] = []): string {
  const families = scheme.families.map(scale => `- ${scale.name}`).join('\n');
  const fontLine = font
    ? `- \`styles/typography.css\`: loads ${font.family} from ${fontSourceName(font)} and sets it as the base font.`
    : '- `styles/typography.css`: sets the base font stack. No web font was chosen, so system fonts are used.';
  const headingLine = headingFont
    ? `- Headings use ${headingFont.family} (\`--font-family-heading\`, and \`font-heading\` in Tailwind). Body text keeps the base font.`
    : null;
  return [
    '# Dev Designer Tool project kit',
    '',
    'Generated colors and typography for a project. Each family has shades from 50 to 900, and the roles',
    'cover surfaces, text and states.',
    '',
    '## Files',
    '',
    '- `tokens/colors.css`: CSS custom properties on `:root`, for example `--color-primary-500`. Dark values sit in `.dark-theme`.',
    '- `tokens/colors.tokens.json`: W3C design tokens (`$value`, `$type`) for token tools.',
    '- `tailwind.config.js`: Tailwind CSS v3 theme colors and font.',
    fontLine,
    ...(headingLine ? [headingLine] : []),
    ...(icons.some(icon => icon.exportable) ? ['- `icons/`: the SVG icons you kept, with a `NOTICE.txt` that names their libraries.'] : []),
    '',
    '## Use with plain CSS',
    '',
    '```css',
    "@import './tokens/colors.css';",
    "@import './styles/typography.css';",
    '```',
    '',
    'Add the `dark-theme` class to `<html>` (or any parent) to switch to the dark values.',
    '',
    '## Use with Tailwind CSS v3',
    '',
    '1. Install Tailwind CSS v3 (`npm i -D tailwindcss@3`).',
    '2. Copy `tailwind.config.js` to the project root, or merge its `theme.extend` into your config.',
    '3. Use the classes, for example `bg-primary-500` or `text-text-primary`.',
    '',
    'Tailwind CSS v4 reads theme values from CSS. Use `tokens/colors.css` with an `@theme` block instead.',
    '',
    '## Families',
    '',
    families,
    '',
  ].join('\n');
}

/** File name of an icon inside the kit, for example `lucide-star.svg`. Unique per catalog entry. */
export function iconFileName(icon: KitIcon): string {
  return `${icon.id.replace(':', '-')}.svg`;
}

/** One SVG per exportable icon, plus a notice naming the libraries so their licenses can be followed. */
function iconFiles(icons: readonly KitIcon[]): KitFile[] {
  const exportable = icons.filter(icon => icon.exportable);
  if (exportable.length === 0) {
    return [];
  }
  const libraries = [...new Set(exportable.map(icon => icon.libraryName))].sort();
  const notice = [
    'These icons come from open-source libraries. Each keeps its own license.',
    'Check the library license before you ship them, and add attribution where it asks for it.',
    '',
    ...libraries.map(library => `- ${library}`),
    '',
    'Licenses are listed at https://aloketewary.github.io/DevDesignerTool/about/licence',
    ''
  ].join('\n');
  return [
    ...exportable.map(icon => ({ path: `icons/${iconFileName(icon)}`, text: `${icon.svg}\n` })),
    { path: 'icons/NOTICE.txt', text: notice }
  ];
}

/** All files of the kit, in the order they appear in the archive. */
export function buildProjectKit(
  scheme: GeneratedScheme,
  font: KitFont | null,
  headingFont: KitFont | null = null,
  icons: readonly KitIcon[] = []
): KitFile[] {
  return [
    { path: 'README.md', text: kitReadme(scheme, font, headingFont, icons) },
    { path: 'tokens/colors.css', text: `${CSS_VARIABLES.text(scheme)}\n${darkColorCss(scheme)}` },
    { path: 'tokens/colors.tokens.json', text: DESIGN_TOKENS.text(scheme) },
    { path: 'tailwind.config.js', text: tailwindConfig(scheme, font, headingFont) },
    { path: 'styles/typography.css', text: typographyCss(font, headingFont) },
  ].concat(iconFiles(icons));
}
