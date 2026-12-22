import { costOf, countFor, ModelPrice } from '../../text-tools/utils/token-cost';
import { formatWindow } from './context-fit';

export type SectionId = 'system' | 'rag' | 'tools' | 'history';

export interface SectionInfo {
  readonly id: SectionId;
  readonly label: string;
  readonly placeholder: string;
}

/** The four parts of a request, in the order they fill the window. */
export const WINDOW_SECTIONS: readonly SectionInfo[] = [
  { id: 'system', label: 'System prompt', placeholder: 'Paste the system or developer prompt' },
  { id: 'tools', label: 'Tool definitions', placeholder: 'Paste the tool or function definitions (JSON)' },
  { id: 'rag', label: 'RAG chunks', placeholder: 'Paste the retrieved passages as they appear in the prompt' },
  { id: 'history', label: 'Chat history', placeholder: 'Paste the earlier messages' },
];

/** Tokens each part has under o200k_base. Other models scale from these. */
export type SectionTokens = Readonly<Record<SectionId, number>>;

/** Models shown when the page opens: a long-window and a small-window model from each provider, plus the ones with a long-prompt rate. */
export const DEFAULT_WINDOW_MODELS: readonly string[] = [
  'gpt-5.5', 'gpt-4o', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-haiku-4-5', 'gemini-4-carbon',
];

/** The prompt alone takes this share of the window or more: the page warns that it is nearly full. */
export const NEAR_SHARE = 0.85;
/** The prompt is this share of the long-prompt threshold or more: the page warns that the higher rate is close. */
export const NEAR_TIER_SHARE = 0.9;

export type WindowStatus = 'fits' | 'near' | 'tight' | 'over';
export type WarningKind = 'over' | 'tight' | 'near' | 'tier' | 'near-tier';

export interface WindowWarning {
  readonly kind: WarningKind;
  readonly text: string;
}

export interface WindowSegment {
  readonly id: SectionId;
  readonly tokens: number;
  /** Share of the bar's length, from 0 to 1. */
  readonly width: number;
}

export interface WindowRow {
  readonly model: ModelPrice;
  /** False when the model's tokenizer is not public and the counts are estimates. */
  readonly exact: boolean;
  readonly segments: readonly WindowSegment[];
  readonly prompt: number;
  readonly reserve: number;
  readonly reserveWidth: number;
  /** Share of the window the prompt takes. Above 1 when it does not fit. */
  readonly used: number;
  /** Tokens left in the window after the prompt. Negative when the prompt is too long. */
  readonly room: number;
  readonly status: WindowStatus;
  /** Where the window ends along the bar, from 0 to 1. Less than 1 when the request overflows it. */
  readonly limitAt: number;
  /** Where the long-prompt rate starts along the bar, or null for a model that has no such rate. */
  readonly tierAt: number | null;
  readonly warnings: readonly WindowWarning[];
  /** USD for the prompt alone, one request. */
  readonly inputCost: number;
}

/** How one model's window holds a request made of `sections`, with `reserve` tokens kept for the reply. */
export function windowRow(model: ModelPrice, sections: SectionTokens, reserve: number): WindowRow {
  const counts = WINDOW_SECTIONS.map(info => ({ id: info.id, ...countFor(model, sections[info.id]) }));
  const prompt = counts.reduce((sum, entry) => sum + entry.tokens, 0);
  // The bar is as long as the window, or as long as the request when that is more, so the overflow stays visible.
  const track = Math.max(model.context, prompt + reserve);
  const room = model.context - prompt;
  const status: WindowStatus =
    room < 0 ? 'over' : room < reserve ? 'tight' : prompt / model.context >= NEAR_SHARE ? 'near' : 'fits';
  return {
    model,
    exact: model.tokenizer === 'o200k',
    segments: counts.map(entry => ({ id: entry.id, tokens: entry.tokens, width: entry.tokens / track })),
    prompt,
    reserve,
    reserveWidth: reserve / track,
    used: prompt / model.context,
    room,
    status,
    limitAt: model.context / track,
    tierAt: model.longAbove === undefined ? null : model.longAbove / track,
    warnings: warningsFor(model, prompt, room, reserve, status),
    inputCost: costOf(model, prompt, 0, 1).input,
  };
}

function warningsFor(model: ModelPrice, prompt: number, room: number, reserve: number, status: WindowStatus): WindowWarning[] {
  const warnings: WindowWarning[] = [];
  if (status === 'over') {
    warnings.push({
      kind: 'over',
      text: `${count(-room)} tokens over the window. The request is rejected or cut unless you trim it, for example the oldest chat history or the lowest-ranked chunks.`,
    });
  } else if (status === 'tight') {
    warnings.push({
      kind: 'tight',
      text: `Only ${count(room)} tokens are left for the reply, less than the ${count(reserve)} you keep for it. The reply can be cut off.`,
    });
  } else if (status === 'near') {
    warnings.push({
      kind: 'near',
      text: `The prompt takes ${Math.round((prompt / model.context) * 100)}% of the window. Chat history and retrieved chunks are what usually has to be trimmed next.`,
    });
  }
  if (model.longAbove !== undefined && prompt > 0) {
    const from = rates(model.input, model.output);
    const to = rates(model.longInput ?? model.input, model.longOutput ?? model.output);
    if (prompt > model.longAbove) {
      warnings.push({
        kind: 'tier',
        text: `Above ${formatWindow(model.longAbove)} tokens the whole request is billed at the long-prompt rate: ${from} becomes ${to}.`,
      });
    } else if (prompt >= model.longAbove * NEAR_TIER_SHARE) {
      warnings.push({
        kind: 'near-tier',
        text: `${count(model.longAbove - prompt + 1)} more tokens move the whole request to the long-prompt rate (above ${formatWindow(model.longAbove)}): ${from} becomes ${to}.`,
      });
    }
  }
  return warnings;
}

function count(tokens: number): string {
  return tokens.toLocaleString('en-US');
}

/** "$2 in, $10 out per 1M tokens". */
function rates(input: number, output: number): string {
  return `$${Number(input.toFixed(3))} in, $${Number(output.toFixed(3))} out per 1M tokens`;
}
