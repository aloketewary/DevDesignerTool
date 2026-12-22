import { parseRegex } from './regex-ast';
import { ExplainStep, explainRegex } from './regex-explain';
import { RedosFinding, findRedos } from './regex-redos';

export interface PatternSegment {
  readonly text: string;
  /** The innermost capture group around this text, from 1, or 0. */
  readonly group: number;
  /** True when the text is part of a ReDoS finding. */
  readonly risk: boolean;
}

export interface RegexGroupInfo {
  readonly index: number;
  readonly name: string | null;
  readonly source: string;
}

export interface RegexAnalysis {
  readonly steps: readonly ExplainStep[];
  readonly groups: readonly RegexGroupInfo[];
  readonly segments: readonly PatternSegment[];
  readonly findings: readonly RedosFinding[];
}

interface Range {
  readonly start: number;
  readonly end: number;
}

function cutSegments(pattern: string, groups: readonly (Range & { index: number })[], risks: readonly Range[]): PatternSegment[] {
  const points = new Set<number>([0, pattern.length]);
  for (const range of [...groups, ...risks]) {
    points.add(range.start);
    points.add(range.end);
  }
  const cuts = [...points].sort((a, b) => a - b);
  const segments: PatternSegment[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [start, end] = [cuts[i], cuts[i + 1]];
    const around = groups.filter(group => group.start <= start && group.end >= end);
    const innermost = around.reduce<(Range & { index: number }) | null>(
      (best, group) => (!best || group.end - group.start < best.end - best.start ? group : best),
      null
    );
    const group = innermost?.index ?? 0;
    const risk = risks.some(range => range.start <= start && range.end >= end);
    const last = segments[segments.length - 1];
    if (last && last.group === group && last.risk === risk) {
      segments[segments.length - 1] = { ...last, text: last.text + pattern.slice(start, end) };
    } else {
      segments.push({ text: pattern.slice(start, end), group, risk });
    }
  }
  return segments;
}

/**
 * Explains a pattern, colors its capture groups and checks it for catastrophic backtracking. Returns null for an
 * empty pattern or one the engine rejects, because the tester already reports the syntax error.
 */
export function analyzeRegex(pattern: string, flags: string): RegexAnalysis | null {
  if (!pattern) {
    return null;
  }
  try {
    new RegExp(pattern, flags);
    const parsed = parseRegex(pattern, flags);
    const findings = findRedos(parsed, pattern);
    return {
      steps: explainRegex(parsed, pattern, flags),
      groups: parsed.groups.map(group => ({ index: group.index, name: group.name, source: pattern.slice(group.start, group.end) })),
      segments: cutSegments(pattern, parsed.groups, findings),
      findings,
    };
  } catch {
    return null;
  }
}
