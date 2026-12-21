// Builds src/assets/config/fonts_data.json from three public catalogs:
//   google      Google Fonts families, listed by Fontsource (type "google"), files served by jsDelivr.
//   fontsource  Open-source families that are not on Google Fonts (Fontsource type "other").
//   fontshare   Fontshare (Indian Type Foundry) families.
// Unlike the icon sets, this needs the network, so run it by hand (`yarn fonts:generate`) and commit the
// result. The build only reads the committed file. Every preview file URL is checked and dropped if it fails.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'src/assets/config/fonts_data.json');

const FONTSOURCE_LIST = 'https://api.fontsource.org/v1/fonts';
const FONTSHARE_LIST = 'https://api.fontshare.com/v2/fonts?limit=100';
const JSDELIVR = 'https://cdn.jsdelivr.net/fontsource/fonts';
const CONCURRENCY = 24;

const getJson = async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
};

/** Same id the app uses in `fonts/:fontId`, so duplicates across sources can be dropped by id. */
const fontId = family => family.trim().toLowerCase().replace(/\s+/g, '-');

const CATEGORY = {
  'sans-serif': 'sans-serif', serif: 'serif', 'slab-serif': 'serif', display: 'display',
  handwriting: 'handwriting', monospace: 'monospace', other: 'display'
};

/** Variant names in the Google catalog style: `regular`, `italic`, `700`, `700italic`. */
const variantName = (weight, italic) => {
  const base = weight === 400 ? (italic ? 'italic' : 'regular') : `${weight}${italic ? 'italic' : ''}`;
  return base;
};

const nearest400 = weights => [...weights].sort((a, b) => Math.abs(a - 400) - Math.abs(b - 400) || a - b)[0];

const fromFontsource = font => {
  const category = CATEGORY[font.category];
  if (!category || font.category === 'icons') return null;
  const weights = [...font.weights].sort((a, b) => a - b);
  if (!weights.length) return null;
  const hasItalic = font.styles.includes('italic');
  const hasNormal = font.styles.includes('normal');
  const variants = weights.flatMap(weight => [
    ...(hasNormal ? [variantName(weight, false)] : []),
    ...(hasItalic ? [variantName(weight, true)] : [])
  ]);
  const regularWeight = weights.includes(400) ? 400 : nearest400(weights);
  return {
    family: font.family,
    category,
    variants,
    subsets: font.subsets,
    version: '',
    lastModified: font.lastModified,
    files: { regular: `${JSDELIVR}/${font.id}@latest/${font.defSubset}-${regularWeight}-${hasNormal ? 'normal' : 'italic'}.woff2` },
    source: font.type === 'google' ? 'google' : 'fontsource',
    slug: font.id,
    license: font.license === 'mit' ? 'MIT' : font.license
  };
};

const FONTSHARE_CATEGORY = { sans: 'sans-serif', serif: 'serif', slab: 'serif', script: 'handwriting', handwritten: 'handwriting', display: 'display', mono: 'monospace' };
const FONTSHARE_LICENSE = { sil_ofl: 'OFL-1.1', itf_ffl: 'ITF Free Font License' };

const fromFontshare = font => {
  const first = String(font.category ?? '').split(',')[0].trim().toLowerCase();
  const category = FONTSHARE_CATEGORY[first] ?? 'display';
  const styles = font.styles ?? [];
  const weightOf = style => Number(style.weight?.weight ?? style.weight?.number ?? 400);
  // A variable style reports weight 0 beside its static styles, so it is not a weight of its own.
  const named = [...new Set(styles.filter(style => weightOf(style) >= 100).map(style => variantName(weightOf(style), !!style.is_italic)))];
  const variants = named.length ? named : ['regular'];
  const upright = styles.filter(style => !style.is_italic);
  const regular = upright.find(style => weightOf(style) === 400) ?? upright.find(style => style.default) ?? upright[0] ?? styles[0];
  if (!regular?.file) return null;
  return {
    family: font.name,
    category,
    variants,
    subsets: [font.script || 'latin'],
    version: String(font.version ?? ''),
    lastModified: String(font.inserted_at ?? '').slice(0, 10),
    files: { regular: `https:${regular.file}.woff2` },
    source: 'fontshare',
    slug: font.slug,
    license: FONTSHARE_LICENSE[font.license_type] ?? String(font.license_type ?? '')
  };
};

/** Runs `task` over `items` with a fixed number in flight. */
const mapLimit = async (items, limit, task) => {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  }));
  return results;
};

/** True when the preview file answers 200 with CORS open, so the browser can load it with FontFace. */
const reachable = async font => {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(font.files.regular, { method: 'HEAD' });
      if (response.ok) return true;
      if (response.status === 404) return false;
    } catch { /* retry */ }
  }
  return false;
};

const main = async () => {
  const [fontsource, fontshare] = await Promise.all([getJson(FONTSOURCE_LIST), getJson(FONTSHARE_LIST)]);
  const candidates = [
    ...fontsource.filter(font => font.type === 'google').map(fromFontsource),
    ...fontsource.filter(font => font.type !== 'google').map(fromFontsource),
    ...fontshare.fonts.map(fromFontshare)
  ].filter(Boolean);

  // The first source to claim a family id keeps it: Google, then Fontsource, then Fontshare.
  const claimed = new Set();
  const unique = candidates.filter(font => {
    const id = fontId(font.family);
    if (claimed.has(id)) return false;
    claimed.add(id);
    return true;
  });

  const checks = await mapLimit(unique, CONCURRENCY, reachable);
  const kept = unique.filter((_, index) => checks[index]);
  const dropped = unique.filter((_, index) => !checks[index]);
  kept.sort((a, b) => a.family.localeCompare(b.family, 'en', { numeric: true, sensitivity: 'base' }));

  writeFileSync(outFile, `${JSON.stringify(kept)}\n`);
  const counts = kept.reduce((acc, font) => ({ ...acc, [font.source]: (acc[font.source] ?? 0) + 1 }), {});
  console.log(`Wrote ${kept.length} families to ${outFile}`, counts);
  if (dropped.length) {
    console.log(`Dropped ${dropped.length} with no reachable preview file:`, dropped.map(font => font.family).join(', '));
  }
  if (candidates.length !== unique.length) {
    console.log(`Skipped ${candidates.length - unique.length} duplicate family names.`);
  }
};

// Keep the previous file if a catalog cannot be read, so a flaky network never empties the app.
main().catch(error => {
  console.error(error);
  try {
    readFileSync(outFile);
    console.error('Kept the existing fonts_data.json.');
  } catch { /* no previous file */ }
  process.exit(1);
});
