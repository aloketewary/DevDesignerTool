// Builds the small icon-name index that global search loads, so it never has to download every icon's SVG.
// Output: src/assets/config/icons/search-index.json (git-ignored, generated before `start` and `build`).
//   { "sets": [["material-filled", "Google Material Icons"], ...], "names": { "arrow-back": [0, 1, 2] } }
// Each key is an icon name in kebab-case; the array lists the indexes of the sets that have it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const outFile = join(srcDir, 'assets/config/icons/search-index.json');

/** `arrow_back`, `Arrow Back` and `fa-arrow-back` all become `arrow-back`. */
const toKey = value =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/^(?:fa-)+/, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

const list = JSON.parse(readFileSync(join(srcDir, 'assets/config/icons_list.json'), 'utf8'));
const sets = [];
const names = new Map();

for (const entry of list) {
  const file = join(srcDir, String(entry.data).replace(/^\.\//, ''));
  if (!existsSync(file)) {
    console.warn(`search-index: skipping "${entry.for}", ${entry.data} is missing`);
    continue;
  }
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const setIndex = sets.length;
  sets.push([entry.for, entry.name]);
  for (const category of data.categories ?? []) {
    for (const icon of category.icons ?? []) {
      const key = toKey(icon.ligature || icon.name);
      if (!key) continue;
      const owners = names.get(key) ?? [];
      if (!owners.includes(setIndex)) owners.push(setIndex);
      names.set(key, owners);
    }
  }
}

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify({ sets, names: Object.fromEntries(names) }));
console.log(`search-index: ${names.size} icon names from ${sets.length} sets`);
