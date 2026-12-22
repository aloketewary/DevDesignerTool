export interface EnvEntry {
  readonly kind: 'entry';
  readonly key: string;
  /** The value without its quotes. Escapes such as `\n` are left as written, so a file round-trips unchanged. */
  readonly value: string;
  readonly quote: '' | '"' | '\'';
  /** A trailing `# comment`, or an empty string. */
  readonly comment: string;
  readonly exported: boolean;
  readonly line: number;
}

export interface EnvComment {
  readonly kind: 'comment';
  readonly text: string;
  readonly line: number;
}

export interface EnvBlank {
  readonly kind: 'blank';
  readonly line: number;
}

/** A line that is not a comment and not `KEY=value`. It is kept as written. */
export interface EnvInvalid {
  readonly kind: 'invalid';
  readonly text: string;
  readonly line: number;
}

export type EnvLine = EnvEntry | EnvComment | EnvBlank | EnvInvalid;

export interface EnvIssue {
  readonly line: number;
  readonly level: 'error' | 'warning';
  readonly message: string;
}

export interface ParsedEnv {
  readonly lines: EnvLine[];
  readonly entries: EnvEntry[];
  readonly issues: EnvIssue[];
}

export interface EnvFormatOptions {
  /** Order the entries by name. Comments directly above an entry move with it. */
  readonly sort: boolean;
  /** With `sort`: a blank line wherever the part of the name before the first underscore changes. */
  readonly groupPrefix: boolean;
  /** Keep only the last entry for a name, the one a loader uses. */
  readonly dedupe: boolean;
  readonly keepComments: boolean;
  readonly stripExport: boolean;
}

export const DEFAULT_ENV_OPTIONS: EnvFormatOptions = { sort: false, groupPrefix: false, dedupe: true, keepComments: true, stripExport: false };

export interface EnvDiff {
  /** In `.env.example` but not in `.env`, in the order of the example. */
  readonly missing: string[];
  /** In `.env` but not in `.env.example`. */
  readonly extra: string[];
  /** In both, with an empty value in `.env`. */
  readonly empty: string[];
  readonly matching: number;
  readonly envCount: number;
  readonly exampleCount: number;
}

const KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
const LOOSE_KEY = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/** Index of the first closing quote in `text`, skipping `\"` inside double quotes, or -1. */
function closingQuote(text: string, quote: string): number {
  for (let index = 0; index < text.length; index++) {
    if (quote === '"' && text[index] === '\\') {
      index++;
    } else if (text[index] === quote) {
      return index;
    }
  }
  return -1;
}

/**
 * Reads the text of a `.env` file the way dotenv does: `KEY=value`, optional `export`, single or double quotes
 * (double quotes may span lines and understand `\n`), and `# comments`. Problems are listed in `issues`; the text is
 * never rejected as a whole.
 */
export function parseEnv(text: string): ParsedEnv {
  const source = text.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split('\n');
  const lines: EnvLine[] = [];
  const issues: EnvIssue[] = [];
  const invalid = (line: number, raw: string, message: string): void => {
    lines.push({ kind: 'invalid', text: raw, line });
    issues.push({ line, level: 'error', message });
  };
  const warn = (line: number, message: string): void => {
    issues.push({ line, level: 'warning', message });
  };

  for (let index = 0; index < source.length; index++) {
    const line = index + 1;
    const raw = source[index].trim();
    if (!raw) {
      lines.push({ kind: 'blank', line });
      continue;
    }
    if (raw.startsWith('#')) {
      lines.push({ kind: 'comment', text: raw, line });
      continue;
    }
    const exported = /^export\s+/.test(raw);
    const body = exported ? raw.replace(/^export\s+/, '') : raw;
    const eq = body.indexOf('=');
    if (eq < 0) {
      invalid(line, raw, 'Expected KEY=value, but this line has no "=".');
      continue;
    }
    const rawKey = body.slice(0, eq);
    const key = rawKey.trim();
    if (!LOOSE_KEY.test(key)) {
      invalid(line, raw, key ? `"${key}" is not a valid name. Use letters, digits and underscores, and do not start with a digit.` : 'The name before "=" is empty.');
      continue;
    }
    if (!KEY.test(key)) {
      warn(line, `${key} contains "." or "-", which a shell cannot export.`);
    }
    if (rawKey !== key) {
      warn(line, `Remove the space before "=" in ${key}.`);
    }
    const rest = body.slice(eq + 1).trimStart();
    const first = rest[0];
    let value: string;
    let quote: EnvEntry['quote'] = '';
    let comment = '';
    if (first === '"' || first === '\'') {
      let buffer = rest.slice(1);
      let end = closingQuote(buffer, first);
      let last = index;
      while (end < 0 && last + 1 < source.length) {
        last++;
        buffer += `\n${source[last]}`;
        end = closingQuote(buffer, first);
      }
      if (end < 0) {
        invalid(line, raw, `The ${first} quote opened here is never closed.`);
        continue;
      }
      const inner = buffer.slice(0, end);
      const after = buffer.slice(end + 1).trim();
      quote = first;
      value = inner;
      if (after.startsWith('#')) {
        comment = after;
      } else if (after) {
        warn(line, `Text after the closing quote of ${key} is ignored.`);
      }
      index = last;
    } else {
      const hash = rest.search(/(^|\s)#/);
      value = (hash >= 0 ? rest.slice(0, hash) : rest).trim();
      comment = hash >= 0 ? rest.slice(hash).trim() : '';
      if (/\s/.test(value)) {
        warn(line, `${key} has spaces and no quotes. A shell would split it. Put the value in quotes.`);
      }
    }
    lines.push({ kind: 'entry', key, value, quote, comment, exported, line });
  }

  const entries = lines.filter((item): item is EnvEntry => item.kind === 'entry');
  const firstLine = new Map<string, number>();
  for (const entry of entries) {
    const seen = firstLine.get(entry.key);
    if (seen === undefined) {
      firstLine.set(entry.key, entry.line);
    } else {
      warn(entry.line, `${entry.key} is already set on line ${seen}. The last value is the one used.`);
    }
  }
  issues.sort((a, b) => a.line - b.line);
  return { lines, entries, issues };
}

function formatValue(entry: EnvEntry): string {
  const { value, quote } = entry;
  if (quote) {
    return `${quote}${value}${quote}`;
  }
  if (!/\s/.test(value)) {
    return value;
  }
  if (!value.includes('"')) {
    return `"${value}"`;
  }
  return value.includes('\'') ? `"${value.replace(/"/g, '\\"')}"` : `'${value}'`;
}

/** One entry as a line of text: `KEY=value`, quoted when it needs to be. */
export function formatEntry(entry: EnvEntry, options: Pick<EnvFormatOptions, 'keepComments' | 'stripExport'>): string {
  const prefix = entry.exported && !options.stripExport ? 'export ' : '';
  const comment = options.keepComments && entry.comment ? ` ${entry.comment}` : '';
  return `${prefix}${entry.key}=${formatValue(entry)}${comment}`;
}

/** Underscores sort before letters and digits, so `DB_HOST` lands next to `DB_PORT` and not after `DBA`. */
function sortKey(key: string): string {
  return key.toUpperCase().replace(/_/g, '\u0001');
}

function prefixOf(key: string): string {
  return key.split('_')[0].toUpperCase();
}

/** Writes a parsed file back out in one tidy style: `KEY=value`, no stray spaces, one blank line at most. */
export function formatEnv(parsed: ParsedEnv, options: EnvFormatOptions): string {
  const lastLine = new Map<string, number>();
  for (const entry of parsed.entries) {
    lastLine.set(entry.key, entry.line);
  }
  const kept = (entry: EnvEntry): boolean => !options.dedupe || lastLine.get(entry.key) === entry.line;
  const out: string[] = [];
  const blank = (): void => {
    if (out.length && out[out.length - 1] !== '') {
      out.push('');
    }
  };

  if (!options.sort) {
    for (const item of parsed.lines) {
      if (item.kind === 'blank') {
        blank();
      } else if (item.kind === 'comment') {
        if (options.keepComments) {
          out.push(item.text);
        }
      } else if (item.kind === 'invalid') {
        out.push(item.text);
      } else if (kept(item)) {
        out.push(formatEntry(item, options));
      }
    }
  } else {
    interface Block { readonly entry: EnvEntry; readonly comments: string[] }
    const blocks: Block[] = [];
    const free: string[] = [];
    const bad: string[] = [];
    let pending: string[] = [];
    for (const item of parsed.lines) {
      if (item.kind === 'comment') {
        pending.push(item.text);
      } else if (item.kind === 'blank') {
        free.push(...pending);
        pending = [];
      } else if (item.kind === 'invalid') {
        bad.push(item.text);
      } else {
        if (kept(item)) {
          blocks.push({ entry: item, comments: pending });
        }
        pending = [];
      }
    }
    free.push(...pending);
    blocks.sort((a, b) => {
      const left = sortKey(a.entry.key);
      const right = sortKey(b.entry.key);
      return left < right ? -1 : left > right ? 1 : 0;
    });
    if (options.keepComments && free.length) {
      out.push(...free);
      blank();
    }
    let previous = '';
    for (const block of blocks) {
      const prefix = prefixOf(block.entry.key);
      if (options.groupPrefix && previous && prefix !== previous) {
        blank();
      }
      if (options.keepComments) {
        out.push(...block.comments);
      }
      out.push(formatEntry(block.entry, options));
      previous = prefix;
    }
    if (bad.length) {
      blank();
      out.push(...bad);
    }
  }
  while (out.length && out[out.length - 1] === '') {
    out.pop();
  }
  return out.length ? `${out.join('\n')}\n` : '';
}

function lastByKey(entries: readonly EnvEntry[]): Map<string, EnvEntry> {
  return new Map(entries.map(entry => [entry.key, entry]));
}

/** Compares the names in a `.env` with those in a `.env.example`. Values are only checked for being empty. */
export function compareEnv(envText: string, exampleText: string): EnvDiff {
  const env = lastByKey(parseEnv(envText).entries);
  const example = lastByKey(parseEnv(exampleText).entries);
  const missing = [...example.keys()].filter(key => !env.has(key));
  const extra = [...env.keys()].filter(key => !example.has(key));
  const shared = [...env.keys()].filter(key => example.has(key));
  return {
    missing,
    extra,
    empty: shared.filter(key => env.get(key)!.value === ''),
    matching: shared.length,
    envCount: env.size,
    exampleCount: example.size,
  };
}

/** Your `.env` as written, with the names it lacks added at the end using the values from `.env.example`. */
export function addMissing(envText: string, exampleText: string): string {
  const { missing } = compareEnv(envText, exampleText);
  const base = envText.replace(/\s+$/, '');
  if (!missing.length) {
    return base ? `${base}\n` : '';
  }
  const example = lastByKey(parseEnv(exampleText).entries);
  const added = missing.map(key => formatEntry(example.get(key)!, { keepComments: false, stripExport: false }));
  return `${base}${base ? '\n\n' : ''}# Added from .env.example\n${added.join('\n')}\n`;
}
