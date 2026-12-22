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
  /** Where each numbered group matched, in the text. Null for a group that did not take part, or when the browser gives no positions. */
  readonly spans: readonly ({ readonly start: number; readonly end: number } | null)[];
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
  const flags = request.flags.includes('g') ? request.flags : `${request.flags}g`;
  let regex: RegExp;
  try {
    // The d flag adds the position of every group. A browser without it still runs the pattern, with no group colors.
    regex = new RegExp(request.pattern, `${flags}d`);
  } catch {
    try {
      regex = new RegExp(request.pattern, flags);
    } catch (error) {
      return { ok: false, kind: 'syntax', message: error instanceof Error ? error.message : String(error) };
    }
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
      spans: (found.indices?.slice(1) ?? found.slice(1).map(() => undefined)).map(span => (span ? { start: span[0], end: span[1] } : null)),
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

/** How many group colors there are before they repeat. */
export const GROUP_COLORS = 6;
/** The style class for a capture group, `g0` to `g5`. */
export const groupColorClass = (group: number): string => `g${(group - 1) % GROUP_COLORS}`;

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

export interface GroupSegment {
  readonly text: string;
  /** Position of the match in the list, or -1 for text between matches. */
  readonly match: number;
  /** The innermost capture group around this text, from 1, or 0 when it is outside every group. */
  readonly group: number;
}

/** Like `highlightSegments`, and cuts each match again at the edges of its capture groups. */
export function groupSegments(text: string, matches: readonly RegexMatch[]): GroupSegment[] {
  const segments: GroupSegment[] = [];
  const plain = (value: string): void => {
    if (value) {
      segments.push({ text: value, match: -1, group: 0 });
    }
  };
  let position = 0;
  matches.forEach((match, index) => {
    if (match.end === match.index || match.index < position) {
      return;
    }
    plain(text.slice(position, match.index));
    const spans = match.spans
      .map((span, order) => (span && span.end > span.start ? { group: order + 1, start: Math.max(span.start, match.index), end: Math.min(span.end, match.end) } : null))
      .filter(span => span !== null && span.end > span.start);
    const cuts = [...new Set([match.index, match.end, ...spans.flatMap(span => [span.start, span.end])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [start, end] = [cuts[i], cuts[i + 1]];
      const around = spans.filter(span => span.start <= start && span.end >= end);
      const innermost = around.reduce<(typeof around)[number] | null>((best, span) => (!best || span.end - span.start <= best.end - best.start ? span : best), null);
      const group = innermost?.group ?? 0;
      const last = segments[segments.length - 1];
      if (last && last.match === index && last.group === group) {
        segments[segments.length - 1] = { ...last, text: last.text + text.slice(start, end) };
      } else {
        segments.push({ text: text.slice(start, end), match: index, group });
      }
    }
    position = match.end;
  });
  plain(text.slice(position));
  return segments;
}
