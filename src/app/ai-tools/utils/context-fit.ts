import { countFor, ModelPrice, Provider, TokenCount } from '../../text-tools/utils/token-cost';

export type FitStatus = 'fits' | 'tight' | 'over';

export interface FitRow {
  readonly model: ModelPrice;
  readonly count: TokenCount;
  /** Share of the context window the prompt takes. Above 1 when it does not fit. */
  readonly used: number;
  /** Tokens left for the reply. Negative when the prompt alone is too long. */
  readonly room: number;
  /** `tight` means the prompt fits but leaves less than the reply reserve. */
  readonly status: FitStatus;
}

export interface FitGroup {
  readonly provider: Provider;
  readonly rows: readonly FitRow[];
}

/** How one model's context window holds a prompt that o200k_base counts as `o200kTokens`, with `reserve` tokens kept for the reply. */
export function fitFor(model: ModelPrice, o200kTokens: number, reserve: number): FitRow {
  const count = countFor(model, o200kTokens);
  const room = model.context - count.tokens;
  const status: FitStatus = room < 0 ? 'over' : room < reserve ? 'tight' : 'fits';
  return { model, count, used: count.tokens / model.context, room, status };
}

/** Every model, grouped by provider in list order. */
export function fitGroups(models: readonly ModelPrice[], o200kTokens: number, reserve: number): FitGroup[] {
  const groups: FitGroup[] = [];
  for (const model of models) {
    const row = fitFor(model, o200kTokens, reserve);
    const group = groups.find(entry => entry.provider === model.provider);
    if (group) {
      (group.rows as FitRow[]).push(row);
    } else {
      groups.push({ provider: model.provider, rows: [row] });
    }
  }
  return groups;
}

/** A context size as a short label: 200000 as "200K", 1048576 as "1M". */
export function formatWindow(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${trim(tokens / 1_000_000)}M`;
  }
  if (tokens >= 1000) {
    return `${trim(tokens / 1000)}K`;
  }
  return String(tokens);
}

function trim(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** A share of the window as a percentage that never reads 0% for a prompt that has some tokens. */
export function formatShare(used: number): string {
  if (used <= 0) {
    return '0%';
  }
  const percent = used * 100;
  if (percent < 0.1) {
    return '<0.1%';
  }
  return percent < 10 ? `${percent.toFixed(1)}%` : `${Math.round(percent)}%`;
}
