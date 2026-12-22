/**
 * Rebuilds src/app/text-tools/data/model-prices.json for the Tokens tool.
 * Needs internet (reads the LiteLLM price list). Run with `yarn prices:generate`, then compare the
 * result with the providers' own pricing pages (linked in the output) before committing.
 *
 * Prices are USD per 1M tokens, standard tier. `tokenizer` says how the app counts tokens:
 *  - o200k: exact, counted in the browser with OpenAI's o200k_base
 *  - claude, claude-legacy, gemini: estimated from the o200k count (see token-cost.ts)
 */
import { writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';
const OUT = new URL('../src/app/text-tools/data/model-prices.json', import.meta.url);

const MODELS = [
  ['openai', 'gpt-6.3-astra', 'GPT-6.3 Astra', 'o200k'],
  ['openai', 'gpt-6.2-sol', 'GPT-6.2 Sol', 'o200k'],
  ['openai', 'gpt-6.1-terra', 'GPT-6.1 Terra', 'o200k'],
  ['openai', 'gpt-6-luna', 'GPT-6 Luna', 'o200k'],
  ['openai', 'gpt-5.5', 'GPT-5.5', 'o200k'],
  ['openai', 'gpt-5.4-mini', 'GPT-5.4 mini', 'o200k'],
  ['openai', 'gpt-4.1', 'GPT-4.1', 'o200k'],
  ['openai', 'gpt-4o', 'GPT-4o', 'o200k'],
  ['openai', 'gpt-4o-mini', 'GPT-4o mini', 'o200k'],
  ['anthropic', 'claude-fable-5-2', 'Claude Fable 5.2', 'claude'],
  ['anthropic', 'claude-opus-5-6', 'Claude Opus 5.6', 'claude'],
  ['anthropic', 'claude-sonnet-5-6', 'Claude Sonnet 5.6', 'claude'],
  ['anthropic', 'claude-haiku-5-5', 'Claude Haiku 5.5', 'claude'],
  ['anthropic', 'claude-haiku-4-5', 'Claude Haiku 4.5', 'claude-legacy'],
  ['google', 'gemini/gemini-4-carbon', 'Gemini 4 Carbon', 'gemini'],
  ['google', 'gemini/gemini-4-neon', 'Gemini 4 Neon', 'gemini'],
  ['google', 'gemini/gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'gemini'],
  ['google', 'gemini/gemini-3.8-flash', 'Gemini 3.8 Flash', 'gemini'],
  ['google', 'gemini/gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite', 'gemini'],
];

const perMillion = value => Math.round(value * 1e6 * 1e6) / 1e6;

const response = await fetch(SOURCE);
if (!response.ok) {
  throw new Error(`Price list request failed: ${response.status}`);
}
const list = await response.json();

const models = MODELS.map(([provider, key, label, tokenizer]) => {
  const entry = list[key];
  if (!entry) {
    throw new Error(`${key} is not in the price list`);
  }
  const model = {
    id: key.replace('gemini/', ''),
    label,
    provider,
    tokenizer,
    context: entry.max_input_tokens,
    input: perMillion(entry.input_cost_per_token),
    output: perMillion(entry.output_cost_per_token),
  };
  // A few models bill a whole request at a higher rate once its prompt passes a size.
  for (const above of [272, 200, 100]) {
    const longInput = entry[`input_cost_per_token_above_${above}k_tokens`];
    const longOutput = entry[`output_cost_per_token_above_${above}k_tokens`];
    if (longInput !== undefined && longOutput !== undefined) {
      model.longAbove = above * 1000;
      model.longInput = perMillion(longInput);
      model.longOutput = perMillion(longOutput);
      break;
    }
  }
  return model;
});

const data = {
  updated: new Date().toISOString().slice(0, 10),
  currency: 'USD',
  unit: 'per 1M tokens',
  sources: {
    openai: 'https://developers.openai.com/api/docs/pricing',
    anthropic: 'https://platform.claude.com/docs/en/about-claude/pricing',
    google: 'https://aistudio.google.com/docs/pricing',
  },
  models,
};

writeFileSync(OUT, JSON.stringify(data, null, 2) + '\n');
console.log(`Wrote ${models.length} models to ${OUT.pathname}`);
