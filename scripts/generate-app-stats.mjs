#!/usr/bin/env node
// Writes src/assets/config/app_stats.json from the bundled data files.
// Run after updating any icon, font, or color data: `yarn stats`.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => JSON.parse(readFileSync(join(root, relative), 'utf8'));

const countIcons = (data) => data.categories.reduce((sum, category) => sum + category.icons.length, 0);

// Collections that have bundled icon data. Keep in sync with IconComponent (MDI is still unavailable).
const COLLECTIONS_WITH_DATA = ['material', 'fa'];
const SAMPLE_ICONS = ['home', 'search', 'settings', 'favorite', 'notifications', 'shopping_cart', 'star', 'lock', 'folder', 'check_circle'];
const SAMPLE_FONTS = ['Inter', 'Roboto', 'Lora', 'Playfair Display', 'JetBrains Mono', 'Geist'];
const SAMPLE_SWATCH_COUNT = 8;

const listed = read('src/assets/config/icons_list.json');
const available = listed.filter(entry => COLLECTIONS_WITH_DATA.includes(entry.for));

const materialData = read('src/assets/config/icon_data.json');
const faData = read('src/assets/config/font_awesome_icon_data.json');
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
    total: countIcons(materialData) + countIcons(faData),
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
