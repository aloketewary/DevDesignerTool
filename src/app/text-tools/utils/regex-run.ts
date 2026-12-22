export interface RegexRequest {
  readonly pattern: string;
  /** Any of `gimsu`. `g` finds every match, otherwise only the first. */
  readonly flags: string;
  readonly text: string;
  /** Replacement text, with `$1`, `$<name>` and `$&` as in `String.replace`. Null skips the replacement. */
  readonly replacement: string | null;
}

export interface RegexMatch {
  readonly index: number;
  readonly end: number;
  readonly text: string;
  /** Numbered groups, from group 1. Null for a group that did not take part. */
  readonly groups: readonly (string | null)[];
  /** Named groups, in the order the pattern names them. */
  readonly named: readonly { readonly name: string; readonly value: string | null }[];
}

export type RegexResponse =
  | { readonly ok: true; readonly matches: readonly RegexMatch[]; readonly truncated: boolean; readonly replaced: string | null }
  | { readonly ok: false; readonly kind: 'syntax'; readonly message: string }
  | { readonly ok: false; readonly kind: 'timeout' };

/** Most matches kept. A pattern like `.` over a long text would otherwise return one per character. */
export const MAX_MATCHES = 1000;

/**
 * Runs the pattern over the text. This is synchronous and cannot be interrupted, so the app calls it
 * inside a Web Worker that can be stopped. A pattern with nested quantifiers such as `(a+)+$` can take
 * exponential time on some inputs.
 */
export function runRegex(request: RegexRequest): RegexResponse {
  let regex: RegExp;
  try {
    regex = new RegExp(request.pattern, request.flags.includes('g') ? request.flags : `${request.flags}g`);
  } catch (error) {
    return { ok: false, kind: 'syntax', message: error instanceof Error ? error.message : String(error) };
  }
  const all = request.flags.includes('g');
  const matches: RegexMatch[] = [];
  let truncated = false;
  for (const found of request.text.matchAll(regex)) {
    if (matches.length >= MAX_MATCHES) {
      truncated = true;
      break;
    }
    const named = Object.entries(found.groups ?? {}).map(([name, value]) => ({ name, value: value ?? null }));
    matches.push({
      index: found.index,
      end: found.index + found[0].length,
      text: found[0],
      groups: found.slice(1).map(group => group ?? null),
      named,
    });
    if (!all) {
      break;
    }
  }
  let replaced: string | null = null;
  if (request.replacement !== null) {
    replaced = request.text.replace(all ? regex : new RegExp(request.pattern, request.flags), request.replacement);
  }
  return { ok: true, matches, truncated, replaced };
}

export interface HighlightSegment {
  readonly text: string;
  /** Position of the match in the list, or -1 for text between matches. */
  readonly match: number;
}

/** Cuts the text into plain and matched parts, in order. Empty matches have no text to show and are skipped. */
export function highlightSegments(text: string, matches: readonly RegexMatch[]): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  let position = 0;
  matches.forEach((match, index) => {
    if (match.end === match.index || match.index < position) {
      return;
    }
    if (match.index > position) {
      segments.push({ text: text.slice(position, match.index), match: -1 });
    }
    segments.push({ text: match.text, match: index });
    position = match.end;
  });
  if (position < text.length) {
    segments.push({ text: text.slice(position), match: -1 });
  }
  return segments;
}
