import { costOf, countFor, formatUsd, loadCounter, minifyIfJson, ModelPrice, PRICE_LIST, PROVIDERS } from './token-cost';

const MODEL: ModelPrice = {
  id: 'test',
  label: 'Test',
  provider: 'openai',
  tokenizer: 'o200k',
  context: 1000,
  input: 2,
  output: 10,
  longAbove: 500,
  longInput: 4,
  longOutput: 15,
};

describe('token cost', () => {
  it('counts exactly with OpenAI models and estimates the others', () => {
    expect(countFor({ tokenizer: 'o200k' }, 100)).toEqual({ tokens: 100, low: 100, high: 100, exact: true });
    const claude = countFor({ tokenizer: 'claude' }, 100);
    expect(claude.exact).toBeFalse();
    expect(claude.tokens).toBe(150);
    expect(claude.low).toBeLessThan(claude.tokens);
    expect(claude.high).toBeGreaterThan(claude.tokens);
    expect(countFor({ tokenizer: 'gemini' }, 100).tokens).toBe(100);
  });

  it('prices input and output per million tokens and multiplies by requests', () => {
    const cost = costOf(MODEL, 100, 200, 1);
    expect(cost.input).toBeCloseTo(0.0002, 10);
    expect(cost.output).toBeCloseTo(0.002, 10);
    expect(cost.total).toBeCloseTo(0.0022, 10);
    expect(cost.longRate).toBeFalse();
    expect(costOf(MODEL, 100, 200, 10).total).toBeCloseTo(0.022, 10);
  });

  it('bills the whole request at the long rates once the prompt passes the limit', () => {
    expect(costOf(MODEL, 500, 100, 1).longRate).toBeFalse();
    const cost = costOf(MODEL, 501, 100, 1);
    expect(cost.longRate).toBeTrue();
    expect(cost.input).toBeCloseTo((501 * 4) / 1e6, 10);
    expect(cost.output).toBeCloseTo((100 * 15) / 1e6, 10);
  });

  it('shows more decimals for small amounts', () => {
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatUsd(12.3456)).toBe('$12.35');
    expect(formatUsd(0.0456)).toBe('$0.0456');
    expect(formatUsd(0.000123)).toBe('$0.000123');
  });

  it('minifies JSON only when that makes it shorter', () => {
    expect(minifyIfJson('{\n  "a": 1,\n  "b": [1, 2]\n}')).toBe('{"a":1,"b":[1,2]}');
    expect(minifyIfJson('{"a":1}')).toBeNull();
    expect(minifyIfJson('not json')).toBeNull();
    expect(minifyIfJson('{ broken')).toBeNull();
    expect(minifyIfJson('')).toBeNull();
  });

  it('counts OpenAI tokens with o200k_base, special-token text included', async () => {
    const count = await loadCounter();
    expect(count('Hello, world!')).toBe(4);
    expect(count('')).toBe(0);
    expect(() => count('a <|endoftext|> b')).not.toThrow();
  });

  it('lists priced models for every provider with sane prices', () => {
    for (const provider of PROVIDERS) {
      expect(PRICE_LIST.models.some(model => model.provider === provider)).toBeTrue();
    }
    for (const model of PRICE_LIST.models) {
      expect(model.input).toBeGreaterThan(0);
      expect(model.output).toBeGreaterThanOrEqual(model.input);
      expect(model.context).toBeGreaterThan(0);
      if (model.longAbove !== undefined) {
        expect(model.longInput).toBeGreaterThanOrEqual(model.input);
      }
    }
    expect(PRICE_LIST.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
