export type SqlMode = 'format' | 'compact';

export interface SqlOptions {
  readonly mode: SqlMode;
  /** Spaces per indent level. */
  readonly indent: 2 | 4;
  /** Write keywords such as SELECT and WHERE in capitals. */
  readonly uppercase: boolean;
}

export const DEFAULT_SQL: SqlOptions = { mode: 'format', indent: 2, uppercase: true };

type TokenType = 'word' | 'string' | 'quoted' | 'number' | 'line-comment' | 'block-comment' | 'operator' | 'punct';

interface Token {
  readonly type: TokenType;
  readonly text: string;
}

const KEYWORDS = new Set([
  'ADD', 'ALL', 'ALTER', 'AND', 'ANY', 'AS', 'ASC', 'BETWEEN', 'BY', 'CASE', 'CAST', 'CHECK', 'COLUMN', 'CONSTRAINT', 'CREATE', 'CROSS', 'CURRENT_DATE',
  'CURRENT_TIMESTAMP', 'DEFAULT', 'DELETE', 'DESC', 'DISTINCT', 'DROP', 'ELSE', 'END', 'EXCEPT', 'EXISTS', 'FALSE', 'FETCH', 'FIRST', 'FOREIGN', 'FROM',
  'FULL', 'GROUP', 'HAVING', 'IF', 'ILIKE', 'IN', 'INDEX', 'INNER', 'INSERT', 'INTERSECT', 'INTO', 'IS', 'JOIN', 'KEY', 'LAST', 'LEFT', 'LIKE', 'LIMIT',
  'NATURAL', 'NOT', 'NULL', 'NULLS', 'OFFSET', 'ON', 'ONLY', 'OR', 'ORDER', 'OUTER', 'OVER', 'PARTITION', 'PRIMARY', 'REFERENCES', 'RETURNING', 'RIGHT',
  'ROWS', 'SELECT', 'SET', 'TABLE', 'THEN', 'TRUE', 'UNION', 'UNIQUE', 'UPDATE', 'USING', 'VALUES', 'VIEW', 'WHEN', 'WHERE', 'WINDOW', 'WITH',
]);

/** Phrases written as one keyword, longest first so `LEFT OUTER JOIN` wins over `LEFT JOIN`. */
const PHRASES = [
  'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'NATURAL JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN', 'OUTER JOIN',
  'GROUP BY', 'ORDER BY', 'PARTITION BY', 'INSERT INTO', 'DELETE FROM', 'UNION ALL', 'IS NOT', 'NOT IN', 'NOT LIKE', 'NOT BETWEEN', 'NOT EXISTS',
].map(phrase => phrase.split(' '));

/** Keywords that start a new line at the current level. */
const CLAUSES = new Set([
  'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT', 'INSERT INTO', 'VALUES',
  'UPDATE', 'SET', 'DELETE FROM', 'WITH', 'RETURNING', 'WINDOW',
  'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'NATURAL JOIN', 'OUTER JOIN',
]);

/** Clauses whose comma-separated items each get their own line. */
const LISTS = new Set(['SELECT', 'GROUP BY', 'ORDER BY', 'SET', 'RETURNING']);
/** Clauses where AND and OR start a new line. */
const CONDITIONS = new Set(['WHERE', 'HAVING', 'ON']);

const OPERATOR_CHARS = '=<>!+-*/%|&^~:@#?';

function tokenize(sql: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < sql.length) {
    const char = sql[i];
    if (/\s/.test(char)) {
      i++;
    } else if (char === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i);
      const stop = end === -1 ? sql.length : end;
      tokens.push({ type: 'line-comment', text: sql.slice(i, stop).trimEnd() });
      i = stop;
    } else if (char === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      tokens.push({ type: 'block-comment', text: sql.slice(i, stop) });
      i = stop;
    } else if (char === "'" || char === '"' || char === '`') {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === char && sql[j + 1] === char) {
          j += 2;
        } else if (sql[j] === char) {
          break;
        } else {
          j += char === "'" && sql[j] === '\\' ? 2 : 1;
        }
      }
      tokens.push({ type: char === "'" ? 'string' : 'quoted', text: sql.slice(i, j + 1) });
      i = j + 1;
    } else if (char === '[') {
      const end = sql.indexOf(']', i);
      const stop = end === -1 ? sql.length : end + 1;
      tokens.push({ type: 'quoted', text: sql.slice(i, stop) });
      i = stop;
    } else if (/\d/.test(char) || (char === '.' && /\d/.test(sql[i + 1] ?? ''))) {
      const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(sql.slice(i));
      tokens.push({ type: 'number', text: match![0] });
      i += match![0].length;
    } else if (/[A-Za-z_$]/.test(char) || char.charCodeAt(0) > 127) {
      const match = /^[\p{L}\p{N}_$]+/u.exec(sql.slice(i));
      const text = match ? match[0] : char;
      tokens.push({ type: 'word', text });
      i += text.length;
    } else if ('(),;.'.includes(char)) {
      tokens.push({ type: 'punct', text: char });
      i++;
    } else if (OPERATOR_CHARS.includes(char)) {
      let j = i;
      while (j < sql.length && OPERATOR_CHARS.includes(sql[j])) {
        j++;
      }
      // `a=-1` is the operator `=` and a sign, not the operator `=-`.
      while (j - i > 1 && '+-'.includes(sql[j - 1])) {
        j--;
      }
      tokens.push({ type: 'operator', text: sql.slice(i, j) });
      i = j;
    } else {
      tokens.push({ type: 'operator', text: char });
      i++;
    }
  }
  return tokens;
}

/** Joins multi-word keywords such as `GROUP BY` into one token and upper-cases them when asked. */
function mergePhrases(tokens: Token[], uppercase: boolean): Token[] {
  const merged: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type === 'word') {
      const phrase = PHRASES.find(words => words.every((word, k) => tokens[i + k]?.type === 'word' && tokens[i + k].text.toUpperCase() === word));
      if (phrase) {
        merged.push({ type: 'word', text: phrase.join(' ') });
        i += phrase.length - 1;
        continue;
      }
      const upper = token.text.toUpperCase();
      merged.push(KEYWORDS.has(upper) && uppercase ? { type: 'word', text: upper } : token);
      continue;
    }
    merged.push(token);
  }
  return merged;
}

const isKeyword = (token: Token | undefined, ...names: string[]): boolean =>
  token?.type === 'word' && names.includes(token.text.toUpperCase());

interface Frame {
  /** `sub` for a bracketed subquery, `inline` for a function call or list. */
  readonly kind: 'top' | 'sub' | 'inline';
  /** Indent level of this frame's clause keywords. */
  readonly level: number;
  /** Level of the line the bracket was opened on, used for the closing bracket. */
  readonly closeLevel: number;
  clause: string;
  caseLevels: number[];
}

function formatLayout(tokens: Token[], indentSize: number): string {
  const lines: string[] = [];
  let line = '';
  let lineLevel = 0;
  let previous: Token | undefined;
  let afterBreak = true;
  const stack: Frame[] = [{ kind: 'top', level: 0, closeLevel: 0, clause: '', caseLevels: [] }];
  let betweenPending = 0;
  let afterSign = false;

  const frame = (): Frame => stack[stack.length - 1];
  const flush = (): void => {
    if (line.trim()) {
      lines.push(line.trimEnd());
    }
    line = '';
  };
  const breakLine = (level: number): void => {
    flush();
    lineLevel = level;
    line = ' '.repeat(level * indentSize);
    afterBreak = true;
    previous = undefined;
  };
  const tight = (token: Token): boolean =>
    token.text === ',' || token.text === ')' || token.text === ';' || token.text === '.' || token.text === '::';
  const write = (token: Token): void => {
    const noSpace =
      afterBreak ||
      afterSign ||
      tight(token) ||
      previous?.text === '(' ||
      previous?.text === '.' ||
      previous?.text === '::' ||
      (token.text === '(' && previous?.type === 'word' && frame().clause !== 'INSERT INTO' && !CLAUSES.has(previous.text.toUpperCase()) && !isKeyword(previous, 'IN', 'AS', 'ON', 'AND', 'OR', 'NOT', 'EXISTS', 'USING', 'VALUES', 'OVER', 'THEN', 'ELSE', 'WHEN', 'BETWEEN', 'IS', 'LIKE', 'ILIKE')) ||
      (token.text === '(' && previous?.type === 'quoted');
    // A minus or plus right after an operator, a bracket, a comma or a keyword is a sign, as in `x > -1`.
    const sign =
      token.type === 'operator' &&
      (token.text === '-' || token.text === '+') &&
      (!previous || previous.type === 'operator' || ['(', ','].includes(previous.text) || (previous.type === 'word' && KEYWORDS.has(previous.text.toUpperCase())));
    line += (noSpace ? '' : ' ') + token.text;
    afterBreak = false;
    afterSign = sign;
    previous = token;
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next = tokens[i + 1];
    const current = frame();
    const upper = token.type === 'word' ? token.text.toUpperCase() : '';

    if (token.type === 'line-comment') {
      write(token);
      breakLine(lineLevel);
      continue;
    }
    if (token.type === 'block-comment') {
      write(token);
      continue;
    }
    if (token.text === ';' && token.type === 'punct') {
      write(token);
      flush();
      lines.push('');
      stack.length = 1;
      stack[0].clause = '';
      breakLine(0);
      continue;
    }
    if (token.text === '(' && token.type === 'punct') {
      const content = LISTS.has(current.clause) && current.kind !== 'inline' ? current.level + 1 : lineLevel;
      if (isKeyword(next, 'SELECT', 'WITH', 'VALUES')) {
        write(token);
        stack.push({ kind: 'sub', level: content + 1, closeLevel: content, clause: '', caseLevels: [] });
        breakLine(content + 1);
      } else {
        write(token);
        stack.push({ kind: 'inline', level: current.level, closeLevel: current.level, clause: current.clause, caseLevels: [] });
      }
      continue;
    }
    if (token.text === ')' && token.type === 'punct') {
      const closing = stack.length > 1 ? stack.pop()! : current;
      if (closing.kind === 'sub') {
        breakLine(closing.closeLevel);
      }
      write(token);
      continue;
    }
    if (token.text === ',' && token.type === 'punct') {
      write(token);
      if (current.kind !== 'inline' && LISTS.has(current.clause)) {
        breakLine(current.level + 1);
      }
      continue;
    }
    if (upper === 'CASE') {
      write(token);
      current.caseLevels.push(lineLevel);
      continue;
    }
    if ((upper === 'WHEN' || upper === 'ELSE') && current.caseLevels.length) {
      breakLine(current.caseLevels[current.caseLevels.length - 1] + 1);
      write(token);
      continue;
    }
    if (upper === 'END' && current.caseLevels.length) {
      breakLine(current.caseLevels.pop()!);
      write(token);
      continue;
    }
    if (upper === 'BETWEEN') {
      betweenPending++;
      write(token);
      continue;
    }
    if (upper === 'AND' && betweenPending > 0) {
      betweenPending--;
      write(token);
      continue;
    }
    if ((upper === 'AND' || upper === 'OR') && current.kind !== 'inline') {
      if (CONDITIONS.has(current.clause)) {
        breakLine(current.level + 1);
        write(token);
      } else {
        write(token);
      }
      continue;
    }
    if (upper === 'ON' && current.kind !== 'inline') {
      current.clause = 'ON';
      write(token);
      continue;
    }
    if (CLAUSES.has(upper) && current.kind !== 'inline') {
      // A second clause keyword right after another, such as DISTINCT after SELECT, stays on the line.
      if (lines.length || line.trim()) {
        breakLine(current.level);
      } else {
        lineLevel = current.level;
      }
      write(token);
      current.clause = upper;
      if (LISTS.has(upper)) {
        const after = isKeyword(next, 'DISTINCT', 'ALL') ? next : undefined;
        if (after) {
          write(after);
          i++;
        }
        breakLine(current.level + 1);
      }
      continue;
    }
    write(token);
  }
  flush();
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function formatCompact(tokens: Token[]): string {
  let text = '';
  let previous: Token | undefined;
  for (const token of tokens) {
    if (token.type === 'line-comment' || token.type === 'block-comment') {
      continue;
    }
    const noSpace =
      !previous ||
      [',', ')', ';', '.', '::'].includes(token.text) ||
      previous.text === '(' ||
      previous.text === '.' ||
      previous.text === '::' ||
      (token.text === '(' && previous.type === 'word' && !isKeyword(previous, 'IN', 'AS', 'ON', 'AND', 'OR', 'NOT', 'EXISTS', 'USING', 'VALUES', 'OVER', 'THEN', 'ELSE', 'WHEN', 'BETWEEN', 'IS', 'LIKE', 'ILIKE', 'FROM', 'JOIN', 'WHERE', 'SELECT'));
    text += (noSpace ? '' : ' ') + token.text;
    previous = token;
  }
  return text;
}

/**
 * Lays out an SQL statement. This is a tokenizer and a set of line-break rules, not a parser, so it does not
 * check that the SQL is valid. Strings, quoted names and comments are kept as written.
 */
export function formatSql(sql: string, options: SqlOptions = DEFAULT_SQL): string {
  const tokens = mergePhrases(tokenize(sql), options.uppercase);
  return options.mode === 'compact' ? formatCompact(tokens) : formatLayout(tokens, options.indent);
}
