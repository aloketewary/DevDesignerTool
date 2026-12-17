import { FontsData } from '../models/fonts-data';
import { fontWeights, remOf } from './font-details';

describe('font details', () => {
  it('lists the upright weights from the catalog variants, with regular as 400, sorted', () => {
    const font = { variants: ['700', 'italic', 'regular', '300', '700italic'] } as FontsData;

    expect(fontWeights(font)).toEqual([300, 400, 700]);
  });

  it('returns no weights when the catalog has no variants', () => {
    expect(fontWeights({ variants: [] } as unknown as FontsData)).toEqual([]);
    expect(fontWeights({} as FontsData)).toEqual([]);
  });

  it('converts px to rem on a 16px root', () => {
    expect(remOf(56)).toBe(3.5);
    expect(remOf(12)).toBe(0.75);
  });
});
