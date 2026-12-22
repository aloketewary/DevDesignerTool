import { GroupNode, ParsedRegex, QuantNode, RegexNode, literalText } from './regex-ast';

export interface ExplainStep {
  /** How deep the step sits inside groups and alternatives. */
  readonly depth: number;
  /** The part of the pattern this step explains. */
  readonly source: string;
  readonly text: string;
  /** The capture group this step belongs to, from 1, or 0 outside any group. */
  readonly group: number;
}

/** A group's source is shown whole up to this length. A longer one shows its opening and closing text. */
const SHORT_GROUP = 24;

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

function quantText(node: QuantNode): string {
  const { min, max, lazy } = node;
  if (min === max) {
    return max === 0 ? 'zero times' : max === 1 ? 'exactly one time' : `exactly ${plural(max, 'time')}`;
  }
  let times: string;
  if (min === 0 && max === Infinity) {
    times = 'zero or more times';
  } else if (min === 1 && max === Infinity) {
    times = 'one or more times';
  } else if (min === 0 && max === 1) {
    times = 'optionally (zero or one time)';
  } else if (max === Infinity) {
    times = `${plural(min, 'time')} or more`;
  } else {
    times = `between ${min} and ${plural(max, 'time')}`;
  }
  if (min === 0 && max === 1) {
    return lazy ? `${times}, preferring to skip it` : times;
  }
  return `${times}, as ${lazy ? 'few' : 'many'} as possible`;
}

function groupLabel(group: GroupNode): string {
  switch (group.kind) {
    case 'capture':
      return `Capture group ${group.index}`;
    case 'named':
      return `Capture group ${group.index} named "${group.name}"`;
    case 'plain':
      return 'Non-capturing group';
    case 'ahead':
      return 'Look ahead: what follows must match';
    case 'notAhead':
      return 'Negative look ahead: what follows must not match';
    case 'behind':
      return 'Look behind: what comes before must match';
    default:
      return 'Negative look behind: what comes before must not match';
  }
}

function assertText(node: Extract<RegexNode, { type: 'assert' }>, flags: string): string {
  switch (node.kind) {
    case 'start':
      return flags.includes('m') ? 'Match at the start of a line' : 'Match at the start of the text';
    case 'end':
      return flags.includes('m') ? 'Match at the end of a line' : 'Match at the end of the text';
    case 'boundary':
      return 'Match at a word boundary (between a word character and anything else)';
    default:
      return 'Match where there is no word boundary';
  }
}

class Explainer {
  readonly steps: ExplainStep[] = [];

  constructor(private readonly pattern: string, private readonly flags: string, private readonly groups: readonly GroupNode[]) {}

  alternatives(alternatives: readonly (readonly RegexNode[])[], depth: number, group: number): void {
    if (alternatives.length === 1) {
      this.sequence(alternatives[0], depth, group);
      return;
    }
    alternatives.forEach((nodes, index) => {
      const source = nodes.length ? this.pattern.slice(nodes[0].start, nodes[nodes.length - 1].end) : '';
      this.steps.push({
        depth,
        source,
        text: nodes.length ? `Alternative ${index + 1} of ${alternatives.length}:` : `Alternative ${index + 1} of ${alternatives.length}: empty, always matches`,
        group,
      });
      this.sequence(nodes, depth + 1, group);
    });
  }

  private sequence(nodes: readonly RegexNode[], depth: number, group: number): void {
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index];
      if (node.type !== 'char') {
        this.node(node, depth, group);
        continue;
      }
      let last = index;
      while (nodes[last + 1]?.type === 'char') {
        last++;
      }
      const run = nodes.slice(index, last + 1) as readonly Extract<RegexNode, { type: 'char' }>[];
      const source = this.pattern.slice(node.start, nodes[last].end);
      const text =
        run.length === 1
          ? `Match ${literalText(run[0].code)}`
          : `Match the text "${run.map(item => String.fromCodePoint(item.code)).join('')}"`;
      this.steps.push({ depth, source, text, group });
      index = last;
    }
  }

  private node(node: RegexNode, depth: number, group: number): void {
    const source = this.pattern.slice(node.start, node.end);
    switch (node.type) {
      case 'char':
        this.steps.push({ depth, source, text: `Match ${literalText(node.code)}`, group });
        break;
      case 'set':
        this.steps.push({ depth, source, text: `Match ${node.text}`, group });
        break;
      case 'assert':
        this.steps.push({ depth, source, text: assertText(node, this.flags), group });
        break;
      case 'backref': {
        const target = typeof node.ref === 'string' ? this.groups.find(candidate => candidate.name === node.ref) : null;
        const index = target?.index ?? node.index;
        this.steps.push({
          depth,
          source,
          text: typeof node.ref === 'string' ? `Match the same text as the group named "${node.ref}" (group ${index})` : `Match the same text as capture group ${index}`,
          group,
        });
        break;
      }
      case 'group':
        this.group(node, null, depth, group);
        break;
      default:
        if (node.child.type === 'group') {
          this.group(node.child, node, depth, group);
        } else {
          this.steps.push({ depth, source, text: `${this.single(node.child)}, ${quantText(node)}`, group });
        }
    }
  }

  /** The sentence for an atom that is not a group. */
  private single(node: Exclude<RegexNode, QuantNode | GroupNode>): string {
    switch (node.type) {
      case 'char':
        return `Match ${literalText(node.code)}`;
      case 'set':
        return `Match ${node.text}`;
      case 'backref':
        return typeof node.ref === 'string' ? `Match the same text as the group named "${node.ref}"` : `Match the same text as capture group ${node.index}`;
      default:
        return assertText(node, this.flags);
    }
  }

  private group(group: GroupNode, quant: QuantNode | null, depth: number, outer: number): void {
    const end = quant ? quant.end : group.end;
    const whole = this.pattern.slice(group.start, end);
    const quantSource = quant ? this.pattern.slice(quant.quantStart, quant.end) : '';
    const source = whole.length <= SHORT_GROUP ? whole : `${group.open}\u2026)${quantSource}`;
    const label = quant ? `${groupLabel(group)}, repeated ${quantText(quant)}` : groupLabel(group);
    const own = group.index || outer;
    const many = group.alternatives.length > 1;
    this.steps.push({ depth, source, text: many ? `${label}, one of ${group.alternatives.length} alternatives:` : `${label}:`, group: own });
    this.alternatives(group.alternatives, depth + 1, own);
  }
}

/** Walks the parsed pattern in reading order and describes each part in plain English. */
export function explainRegex(parsed: ParsedRegex, pattern: string, flags: string): ExplainStep[] {
  const explainer = new Explainer(pattern, flags, parsed.groups);
  if (parsed.alternatives.length > 1) {
    explainer.steps.push({ depth: 0, source: pattern, text: `One of ${parsed.alternatives.length} alternatives, separated by |:`, group: 0 });
    explainer.alternatives(parsed.alternatives, 1, 0);
  } else {
    explainer.alternatives(parsed.alternatives, 0, 0);
  }
  return explainer.steps;
}
