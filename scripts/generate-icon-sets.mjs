// Builds the open-source icon collections into src/assets/config/icons/<set>.json.
// Sources are the pinned devDependencies, so the output is reproducible. The output
// folder is git-ignored and generated before `start` and `build`.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src/assets/config/icons');

/**
 * Compacts the markup and makes the root <svg> take the text color. Without an explicit fill,
 * a path defaults to black, which disappears on the dark theme (MDI ships this way).
 */
const normalizeSvg = raw => {
  // Comments stay: Lucide puts its ISC license notice in each file.
  const compact = raw.replace(/\s+/g, ' ').trim();
  return compact.replace(/<svg\b([^>]*)>/, (tag, attrs) =>
    /\sfill=/.test(attrs) ? tag : `<svg${attrs} fill="currentColor">`);
};

const readSvgDir = dir =>
  readdirSync(dir)
    .filter(file => file.endsWith('.svg'))
    .sort()
    .map(file => ({
      name: file.slice(0, -'.svg'.length),
      svg: normalizeSvg(readFileSync(join(dir, file), 'utf8'))
    }));

const titleCase = text => text.replace(/\b\w/g, letter => letter.toUpperCase());

/** Groups icons by category key, keeping the given order of categories. */
const toCategories = (icons, categoryOf) => {
  const groups = new Map();
  for (const icon of icons) {
    const label = categoryOf(icon);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(icon);
  }
  return [...groups.entries()].map(([label, items]) => ({
    name: label,
    key: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    icons: items
  }));
};

/** Reads categories.yml from Font Awesome 6: top-level category keys, each with an `icons:` list. */
const readFaCategories = () => {
  const lines = readFileSync(join(root, 'node_modules/@fortawesome/fontawesome-free/metadata/categories.yml'), 'utf8').split('\n');
  const map = new Map();
  let current = null;
  for (const line of lines) {
    const top = line.match(/^([a-z0-9-]+):\s*$/);
    if (top) { current = top[1]; continue; }
    const item = line.match(/^\s+-\s+(\S+)\s*$/);
    if (item && current && !map.has(item[1])) map.set(item[1], current);
  }
  return map;
};

/** Material category per icon name, taken from the existing Material data (`icon_data.json`). */
const readMaterialCategories = () => {
  const data = JSON.parse(readFileSync(join(outDir, '..', 'icon_data.json'), 'utf8'));
  const map = new Map();
  for (const category of data.categories) {
    for (const icon of category.icons) map.set(icon.ligature, titleCase(category.key));
  }
  return map;
};

const build = (set, files, { categoryOf = () => 'All icons', keywordsOf = icon => [icon.name] } = {}) => {
  const icons = files.map(file => ({
    id: `${set}-${file.name}`,
    name: file.name.replace(/[-_]/g, ' '),
    ligature: file.name,
    group_id: '',
    codepoint: '',
    keywords: keywordsOf(file),
    svg: file.svg,
    category: categoryOf(file)
  }));
  const categories = toCategories(icons, icon => icon.category).map(category => ({
    ...category,
    icons: category.icons.map(({ category: _category, ...icon }) => ({ ...icon, group_id: category.key }))
  }));
  return { categories };
};

const sets = {
  mdi: () => {
    const meta = require('@mdi/svg/meta.json');
    const byName = new Map(meta.filter(item => !item.deprecated).map(item => [item.name, item]));
    const dir = join(dirname(require.resolve('@mdi/svg/package.json')), 'svg');
    const files = readSvgDir(dir).filter(file => byName.has(file.name));
    return build('mdi', files, {
      categoryOf: file => titleCase(byName.get(file.name).tags[0] ?? 'Other'),
      keywordsOf: file => byName.get(file.name).tags
    });
  },
  lucide: () => {
    const tags = require('lucide-static/tags.json');
    const dir = join(dirname(require.resolve('lucide-static/package.json')), 'icons');
    return build('lucide', readSvgDir(dir), { keywordsOf: file => tags[file.name] ?? [file.name] });
  },
  tabler: () => {
    const info = require('@tabler/icons/icons.json');
    const dir = join(dirname(require.resolve('@tabler/icons/package.json')), 'icons/outline');
    return build('tabler', readSvgDir(dir).filter(file => info[file.name]), {
      categoryOf: file => info[file.name].category ?? 'Other',
      keywordsOf: file => info[file.name].tags ?? [file.name]
    });
  },
  heroicons: () => {
    const dir = join(dirname(require.resolve('heroicons/package.json')), '24/outline');
    return build('heroicons', readSvgDir(dir));
  },
  phosphor: () => {
    const dir = join(root, 'node_modules/@phosphor-icons/core/assets/regular');
    return build('phosphor', readSvgDir(dir));
  },
  bootstrap: () => {
    const dir = join(dirname(require.resolve('bootstrap-icons/package.json')), 'icons');
    return build('bootstrap', readSvgDir(dir));
  }
};

// Material ships four styles with identical icon names. Categories come from the Material data.
const materialCategories = readMaterialCategories();
for (const style of ['filled', 'outlined', 'round', 'sharp']) {
  sets[`material-${style}`] = () => {
    const dir = join(dirname(require.resolve('@material-design-icons/svg/package.json')), style);
    return build(`material-${style}`, readSvgDir(dir), {
      categoryOf: file => materialCategories.get(file.name) ?? 'More icons',
      keywordsOf: file => [file.name.replace(/_/g, ' ')]
    });
  };
}

// Font Awesome 6 Free: Solid, Regular and Brands. Categories come from categories.yml.
const faCategories = readFaCategories();
for (const style of ['solid', 'regular', 'brands']) {
  sets[`fa6-${style}`] = () => {
    const dir = join(dirname(require.resolve('@fortawesome/fontawesome-free/package.json')), 'svgs', style);
    return build(`fa6-${style}`, readSvgDir(dir), {
      categoryOf: file => titleCase((faCategories.get(file.name) ?? 'more-icons').replace(/-/g, ' ')),
      keywordsOf: file => [file.name.replace(/-/g, ' ')]
    });
  };
}

mkdirSync(outDir, { recursive: true });
for (const [set, make] of Object.entries(sets)) {
  const data = make();
  const count = data.categories.reduce((sum, category) => sum + category.icons.length, 0);
  writeFileSync(join(outDir, `${set}.json`), JSON.stringify(data));
  console.log(`${set}: ${count} icons in ${data.categories.length} categories`);
}
