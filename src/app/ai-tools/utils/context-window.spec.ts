import { ModelPrice } from '../../text-tools/utils/token-cost';
import { WINDOW_SECTIONS, windowRow } from './context-window';

const MODEL: ModelPrice = {
  id: 'test-model', label: 'Test', provider: 'openai', tokenizer: 'o200k', context: 100_000, input: 2, output: 10,
};
const LONG: ModelPrice = { ...MODEL, id: 'long', longAbove: 50_000, longInput: 4, longOutput: 15 };
const CLAUDE: ModelPrice = { ...MODEL, id: 'claude', provider: 'anthropic', tokenizer: 'claude' };

const sections = (system = 0, tools = 0, rag = 0, history = 0) => ({ system, tools, rag, history });

describe('context window', () => {
  it('lists the four parts of a request', () => {
    expect(WINDOW_SECTIONS.map(info => info.id).sort()).toEqual(['history', 'rag', 'system', 'tools']);
  });

  it('adds the parts and sizes each segment against the window', () => {
    const row = windowRow(MODEL, sections(1000, 2000, 10_000, 7000), 4000);
    expect(row.prompt).toBe(20_000);
    expect(row.used).toBeCloseTo(0.2);
    expect(row.room).toBe(80_000);
    expect(row.status).toBe('fits');
    expect(row.exact).toBeTrue();
    expect(row.limitAt).toBe(1);
    expect(row.segments.find(segment => segment.id === 'rag')?.width).toBeCloseTo(0.1);
    expect(row.reserveWidth).toBeCloseTo(0.04);
    expect(row.warnings).toEqual([]);
  });

  it('scales the counts of a model whose tokenizer is not public', () => {
    const row = windowRow(CLAUDE, sections(1000), 0);
    expect(row.prompt).toBe(1500);
    expect(row.exact).toBeFalse();
  });

  it('warns when the prompt is nearly the whole window', () => {
    const row = windowRow(MODEL, sections(0, 0, 90_000), 1000);
    expect(row.status).toBe('near');
    expect(row.warnings.map(warning => warning.kind)).toEqual(['near']);
    expect(row.warnings[0].text).toContain('90%');
  });

  it('warns when the reply reserve no longer fits', () => {
    const row = windowRow(MODEL, sections(0, 0, 98_000), 4000);
    expect(row.status).toBe('tight');
    expect(row.warnings[0].kind).toBe('tight');
    expect(row.warnings[0].text).toContain('2,000 tokens are left');
  });

  it('stretches the bar past the window when the request is too long', () => {
    const row = windowRow(MODEL, sections(0, 0, 120_000, 0), 0);
    expect(row.status).toBe('over');
    expect(row.room).toBe(-20_000);
    expect(row.limitAt).toBeCloseTo(100 / 120);
    expect(row.segments.reduce((sum, segment) => sum + segment.width, 0)).toBeCloseTo(1);
    expect(row.warnings[0].kind).toBe('over');
    expect(row.warnings[0].text).toContain('20,000 tokens over');
  });

  it('warns once the prompt crosses the long-prompt rate and says what changes', () => {
    const row = windowRow(LONG, sections(0, 0, 60_000), 1000);
    expect(row.tierAt).toBeCloseTo(0.5);
    const tier = row.warnings.find(warning => warning.kind === 'tier');
    expect(tier?.text).toContain('Above 50K tokens');
    expect(tier?.text).toContain('$2 in, $10 out per 1M tokens becomes $4 in, $15 out per 1M tokens');
    expect(row.inputCost).toBeCloseTo((60_000 * 4) / 1e6);
  });

  it('warns before the long-prompt rate starts, and not before that', () => {
    expect(windowRow(LONG, sections(0, 0, 46_000), 0).warnings.map(warning => warning.kind)).toEqual(['near-tier']);
    expect(windowRow(LONG, sections(0, 0, 40_000), 0).warnings).toEqual([]);
    expect(windowRow(LONG, sections(0, 0, 50_000), 0).warnings.map(warning => warning.kind)).toEqual(['near-tier']);
  });

  it('has no tier marker or tier warning for a model without a long-prompt rate', () => {
    const row = windowRow(MODEL, sections(0, 0, 60_000), 0);
    expect(row.tierAt).toBeNull();
    expect(row.warnings).toEqual([]);
  });

  it('reports nothing for an empty request', () => {
    const row = windowRow(LONG, sections(), 4000);
    expect(row.prompt).toBe(0);
    expect(row.status).toBe('fits');
    expect(row.warnings).toEqual([]);
  });
});
