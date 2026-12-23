#!/usr/bin/env node
/**
 * Fails when code in a tool folder could send data to a server.
 *
 * Pages in these folders show "Processed locally. Nothing is sent to a server." (`localOnly` on the page header).
 * This check keeps that claim true: it looks for network APIs and external resource URLs in the tool code.
 * A tool that needs the network must live outside these folders and must not set `localOnly`.
 *
 * Dynamic `import()` of a relative or package path is allowed. It loads a chunk of this app, not user data.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const FOLDERS = ['text-tools', 'ai-tools', 'frontend-tools', 'devops-tools', 'prompt'].map(name => join(root, 'src', 'app', name));

const CODE_RULES = [
  { name: 'fetch()', pattern: /(^|[^.\w'"`])fetch\(/ },
  { name: 'HttpClient', pattern: /\bHttpClient\b|@angular\/common\/http/ },
  { name: 'XMLHttpRequest', pattern: /\bXMLHttpRequest\b/ },
  { name: 'sendBeacon', pattern: /\bsendBeacon\b/ },
  { name: 'WebSocket', pattern: /new\s+WebSocket\(/ },
  { name: 'EventSource', pattern: /new\s+EventSource\(/ },
  { name: 'UiService (loads app data over HTTP)', pattern: /\bUiService\b/ },
  { name: 'import() of a URL', pattern: /import\(\s*['"`]https?:/ },
];
const MARKUP_RULES = [
  { name: 'external src or srcset', pattern: /\b(src|srcset)\s*=\s*["']\s*https?:/i },
  { name: 'external stylesheet or CSS url()', pattern: /(<link[^>]+href\s*=\s*["']https?:|url\(\s*["']?https?:)/i },
];

/** Files that mention a network API without using it, with the reason. Keep this list short. */
const ALLOWED = new Map([
  ['text-tools/utils/curl.ts', 'writes fetch() into the code it generates for the user'],
]);

function* walk(folder) {
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      yield* walk(path);
    } else if (!/\.spec\.ts$/.test(name)) {
      yield path;
    }
  }
}

const problems = [];
for (const folder of FOLDERS) {
  for (const file of walk(folder)) {
    const short = relative(join(root, 'src', 'app'), file);
    if (ALLOWED.has(short)) {
      continue;
    }
    const rules = /\.ts$/.test(file) ? CODE_RULES : /\.(html|scss|css)$/.test(file) ? MARKUP_RULES : [];
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      for (const rule of rules) {
        if (rule.pattern.test(line)) {
          problems.push(`${short}:${index + 1}  ${rule.name}\n    ${line.trim().slice(0, 120)}`);
        }
      }
    });
  }
}

if (problems.length) {
  console.error('Local-only check failed. Tool pages claim that nothing is sent to a server, but this code may do that:\n');
  console.error(problems.join('\n'));
  console.error('\nMove the code out of the tool folders and remove `localOnly` from its page, or add the file to ALLOWED with a reason.');
  process.exit(1);
}
console.log(`Local-only check passed (${FOLDERS.length} tool folders, ${ALLOWED.size} allowed file).`);
