import prices from '../data/model-prices.json';

export type TokenizerId = 'o200k' | 'claude' | 'claude-legacy' | 'gemini';
export type Provider = 'openai' | 'anthropic' | 'google';

export interface ModelPrice {
  readonly id: string;
  readonly label: string;
  readonly provider: Provider;
  readonly tokenizer: TokenizerId;
  /** Largest prompt the model accepts, in tokens. */
  readonly context: number;
  /** USD per 1M tokens. */
  readonly input: number;
  readonly output: number;
  /** Some models bill the whole request at the long rates once the prompt is longer than `longAbove`. */
  readonly longAbove?: number;
  readonly longInput?: number;
  readonly longOutput?: number;
}

export interface PriceList {
  readonly updated: string;
  readonly sources: Readonly<Record<Provider, string>>;
  readonly models: readonly ModelPrice[];
}

export const PRICE_LIST = prices as PriceList;

export const PROVIDERS: readonly Provider[] = ['openai', 'anthropic', 'google'];

/**
 * Only OpenAI publishes its tokenizer. Claude and Gemini counts are the o200k_base count times a ratio.
 * Anthropic says Claude 4.7 and later produce about 30% more tokens than earlier Claude models.
 * The ratios are rough and the real figure moves with the text (code and non-English text differ most),
 * so the tool labels these counts as estimates and shows a range.
 */
export const ESTIMATE_RATIO: Readonly<Record<Exclude<TokenizerId, 'o200k'>, number>> = {
  'claude-legacy': 1.2,
  claude: 1.5,
  gemini: 1,
};

/** Half-width of the range shown around an estimate. */
export const ESTIMATE_SPREAD = 0.2;

export interface TokenCount {
  /** Best guess. Exact when `exact` is true. */
  readonly tokens: number;
  readonly low: number;
  readonly high: number;
  readonly exact: boolean;
}

/** Tokens a model would count for a text that o200k_base counts as `o200kTokens`. */
export function countFor(model: Pick<ModelPrice, 'tokenizer'>, o200kTokens: number): TokenCount {
  if (model.tokenizer === 'o200k') {
    return { tokens: o200kTokens, low: o200kTokens, high: o200kTokens, exact: true };
  }
  const tokens = Math.round(o200kTokens * ESTIMATE_RATIO[model.tokenizer]);
  return {
    tokens,
    low: Math.round(tokens * (1 - ESTIMATE_SPREAD)),
    high: Math.round(tokens * (1 + ESTIMATE_SPREAD)),
    exact: false,
  };
}

export interface Cost {
  readonly input: number;
  readonly output: number;
  readonly total: number;
  /** True when the prompt is long enough for the model's higher rates. */
  readonly longRate: boolean;
}

/** USD for `requests` calls that each send `inputTokens` and get back `outputTokens`. */
export function costOf(model: ModelPrice, inputTokens: number, outputTokens: number, requests: number): Cost {
  const longRate = model.longAbove !== undefined && inputTokens > model.longAbove;
  const inputRate = longRate ? (model.longInput ?? model.input) : model.input;
  const outputRate = longRate ? (model.longOutput ?? model.output) : model.output;
  const input = (inputTokens * inputRate * requests) / 1e6;
  const output = (outputTokens * outputRate * requests) / 1e6;
  return { input, output, total: input + output, longRate };
}

export function formatUsd(value: number): string {
  if (value === 0) {
    return '$0.00';
  }
  const digits = value >= 1 ? 2 : value >= 0.01 ? 4 : 6;
  return `$${value.toFixed(digits)}`;
}

/** The text without spaces and line breaks between JSON tokens, or null when it is not JSON or is already compact. */
export function minifyIfJson(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed[0] !== '{' && trimmed[0] !== '[') {
    return null;
  }
  try {
    const compact = JSON.stringify(JSON.parse(trimmed));
    return compact.length < text.length ? compact : null;
  } catch {
    return null;
  }
}

export type CountTokens = (text: string) => number;

/** Loads OpenAI's o200k_base vocabulary on first use. The ranks are a large file, so they stay out of the main bundle. */
export async function loadCounter(): Promise<CountTokens> {
  const { countTokens } = await import('gpt-tokenizer/encoding/o200k_base');
  // Text such as "<|endoftext|>" is counted as the characters it is made of, not rejected.
  return text => countTokens(text, { allowedSpecial: new Set(), disallowedSpecial: new Set() });
}

/** The o200k_base encoder and decoder, for tools that need the tokens themselves and not only their number. */
export interface Encoder {
  readonly encode: (text: string) => number[];
  readonly decode: (tokens: readonly number[]) => string;
}

/** Loads the same vocabulary as `loadCounter`, so a page that uses both downloads it once. */
export async function loadEncoder(): Promise<Encoder> {
  const { encode, decode } = await import('gpt-tokenizer/encoding/o200k_base');
  return {
    encode: text => encode(text, { allowedSpecial: new Set(), disallowedSpecial: new Set() }),
    decode: tokens => decode(tokens as number[]),
  };
}
