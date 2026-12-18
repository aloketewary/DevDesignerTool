#!/usr/bin/env node
// Writes src/assets/config/app_stats.json from the bundled data files.
// Run after updating any icon, font, or color data: `yarn stats`.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => JSON.parse(readFileSync(join(root, relative), 'utf8'));

const countIcons = (data) => data.categories.reduce((sum, category) => sum + category.icons.length, 0);

const SAMPLE_ICONS = ['home', 'search', 'settings', 'favorite', 'notifications', 'shopping_cart', 'star', 'lock', 'folder', 'check_circle'];
const SAMPLE_FONTS = ['Inter', 'Roboto', 'Lora', 'Playfair Display', 'JetBrains Mono', 'Geist'];
const SAMPLE_SWATCH_COUNT = 8;

/** Loads a collection's JSON from its `data` path in icons_list.json. Returns null when the file is missing or broken. */
function loadCollection(dataPath) {
  try {
    return JSON.parse(readFileSync(join(root, 'src', dataPath.replace(/^\.\//, '')), 'utf8'));
  } catch {
    return null;
  }
}

const listed = read('src/assets/config/icons_list.json');
// Every listed collection counts as available when its data loads. The icon browser reads the same files.
const collections = listed
  .map(entry => ({ entry, data: loadCollection(entry.data) }))
  .filter(item => item.data !== null);
const available = collections.map(item => item.entry);

const materialData = read('src/assets/config/icon_data.json');
const fonts = read('src/assets/config/fonts_data.json');
const palettes = read('src/assets/config/color_data.json');

const materialLigatures = new Set(materialData.categories.flatMap(category => category.icons.map(icon => icon.ligature)));
const sampleIcons = SAMPLE_ICONS.filter(name => materialLigatures.has(name)).slice(0, 6);

const fontFamilies = new Set(fonts.map(font => font.family));
const sampleFonts = SAMPLE_FONTS.filter(name => fontFamilies.has(name));

// Medium shade (weight 500) of the first palettes; falls back to the first variation.
const sampleSwatches = palettes.slice(0, SAMPLE_SWATCH_COUNT).map(palette => {
  const shade = palette.variations.find(variation => variation.weight === 500) ?? palette.variations[0];
  return { name: palette.color, hex: shade.hex };
});

const packageVersion = read('package.json').version;

const stats = {
  generatedFrom: [
    'icon_data.json',
    'font_awesome_icon_data.json',
    'fonts_data.json',
    'color_data.json',
    'icons_list.json',
    'package.json',
  ],
  version: packageVersion,
  icons: {
    total: collections.reduce((sum, item) => sum + countIcons(item.data), 0),
    libraries: available.length,
    listed: listed.length,
    sample: sampleIcons,
  },
  fonts: {
    families: fonts.length,
    sample: sampleFonts,
  },
  colors: {
    palettes: new Set(palettes.map(entry => entry.color)).size,
    swatches: sampleSwatches,
  },
};

writeFileSync(join(root, 'src/assets/config/app_stats.json'), `${JSON.stringify(stats, null, 2)}\n`);
console.log(`Wrote app_stats.json: ${stats.icons.total} icons, ${stats.fonts.families} font families, ${stats.colors.palettes} color palettes.`);
