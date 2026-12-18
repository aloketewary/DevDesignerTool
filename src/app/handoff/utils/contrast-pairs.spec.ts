import { hexToRgb, contrastRatio, wcagLevel } from '../../colors/utils/color-utils';
import { generateScheme } from '../../colors/utils/palette-generator';
import { contrastPairs } from './contrast-pairs';

describe('contrastPairs', () => {
  const scheme = generateScheme(() => 0.5, '#3340FF');
  const pairs = contrastPairs(scheme);

  it('checks the six text roles and one button label per color family', () => {
    expect(pairs.length).toBe(6 + 8);
    expect(pairs.some(pair => pair.foreground === 'on-primary' && pair.background === 'primary-500')).toBeTrue();
  });

  it('computes each ratio with the shared WCAG helpers', () => {
    const pair = pairs.find(item => item.foreground === 'text-primary' && item.background === 'background');
    expect(pair).toBeDefined();
    const expected = contrastRatio(hexToRgb(pair!.foregroundHex)!, hexToRgb(pair!.backgroundHex)!);
    expect(pair!.ratio).toBeCloseTo(expected, 10);
    expect(pair!.level).toBe(wcagLevel(expected));
  });

  it('marks only the disabled text pair as exempt', () => {
    const exempt = pairs.filter(pair => pair.exempt).map(pair => pair.foreground);
    expect(exempt).toEqual(['text-disabled']);
  });
});
