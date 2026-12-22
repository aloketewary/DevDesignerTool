import { ModelPrice } from '../../text-tools/utils/token-cost';
import { fitFor, fitGroups, formatShare, formatWindow } from './context-fit';

const model = (patch: Partial<ModelPrice>): ModelPrice => ({
  id: 'm', label: 'M', provider: 'openai', tokenizer: 'o200k', context: 100_000, input: 1, output: 1, ...patch,
});

describe('context fit', () => {
  it('fits when the prompt and the reply reserve both fit', () => {
    const row = fitFor(model({}), 50_000, 4000);
    expect(row.status).toBe('fits');
    expect(row.used).toBe(0.5);
    expect(row.room).toBe(50_000);
  });

  it('is tight when the prompt fits but leaves less than the reserve', () => {
    expect(fitFor(model({}), 98_000, 4000).status).toBe('tight');
    expect(fitFor(model({}), 100_000, 0).status).toBe('fits');
  });

  it('is over when the prompt alone is longer than the window', () => {
    const row = fitFor(model({}), 100_001, 0);
    expect(row.status).toBe('over');
    expect(row.room).toBe(-1);
  });

  it('counts Claude estimates with the model ratio', () => {
    const row = fitFor(model({ tokenizer: 'claude' }), 10_000, 0);
    expect(row.count.tokens).toBe(15_000);
    expect(row.count.exact).toBeFalse();
  });

  it('groups models by provider in list order', () => {
    const groups = fitGroups([model({ id: 'a' }), model({ id: 'b', provider: 'anthropic' }), model({ id: 'c' })], 10, 0);
    expect(groups.map(group => group.provider)).toEqual(['openai', 'anthropic']);
    expect(groups[0].rows.map(row => row.model.id)).toEqual(['a', 'c']);
  });

  it('formats window sizes and shares', () => {
    expect(formatWindow(200_000)).toBe('200K');
    expect(formatWindow(1_048_576)).toBe('1M');
    expect(formatWindow(922_000)).toBe('922K');
    expect(formatShare(0)).toBe('0%');
    expect(formatShare(0.0004)).toBe('<0.1%');
    expect(formatShare(0.052)).toBe('5.2%');
    expect(formatShare(0.5)).toBe('50%');
    expect(formatShare(1.4)).toBe('140%');
  });
});
