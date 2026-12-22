import { Corners, fitUnit, formatRadius, RADIUS_MAX, RADIUS_PRESETS, radiusValue, setCorner } from './border-radius';

const c = (h: number, v = h) => ({ h, v });
const uniform = (value: number): Corners => [c(value), c(value), c(value), c(value)];

describe('border-radius', () => {
  describe('radiusValue', () => {
    it('collapses repeated sides', () => {
      expect(radiusValue(uniform(12), 'px')).toBe('12px');
      expect(radiusValue([c(4), c(8), c(4), c(8)], 'px')).toBe('4px 8px');
      expect(radiusValue([c(4), c(8), c(2), c(8)], 'px')).toBe('4px 8px 2px');
      expect(radiusValue([c(1), c(2), c(3), c(4)], 'px')).toBe('1px 2px 3px 4px');
    });

    it('writes zero without a unit', () => {
      expect(radiusValue([c(0), c(10), c(0), c(10)], 'px')).toBe('0 10px');
    });

    it('adds a slash part only for elliptical corners', () => {
      expect(radiusValue([c(30, 30), c(70, 30), c(70, 70), c(30, 70)], '%')).toBe('30% 70% 70% 30% / 30% 30% 70% 70%');
      expect(radiusValue([c(10, 20), c(10, 20), c(10, 20), c(10, 20)], 'px')).toBe('10px / 20px');
    });
  });

  it('writes CSS and a Tailwind class', () => {
    expect(formatRadius(uniform(8), 'px', 'css')).toBe('border-radius: 8px;');
    expect(formatRadius([c(30, 30), c(70, 30), c(70, 70), c(30, 70)], '%', 'tailwind')).toBe('rounded-[30%_70%_70%_30%_/_30%_30%_70%_70%]');
  });

  describe('setCorner', () => {
    it('changes one axis of one corner when nothing is linked', () => {
      const next = setCorner(uniform(10), 1, 'h', 40, false, false, 'px');
      expect(next[1]).toEqual(c(40, 10));
      expect(next[0]).toEqual(c(10));
    });

    it('keeps a corner circular when the axes are linked', () => {
      expect(setCorner(uniform(10), 2, 'v', 25, false, true, 'px')[2]).toEqual(c(25, 25));
    });

    it('sets every corner when corners are linked', () => {
      expect(setCorner(uniform(10), 0, 'h', 30, true, true, 'px')).toEqual(uniform(30));
    });

    it('keeps the value inside the range of the unit', () => {
      expect(setCorner(uniform(10), 0, 'h', 999, true, true, '%')).toEqual(uniform(RADIUS_MAX['%']));
      expect(setCorner(uniform(10), 0, 'h', -5, true, true, 'px')).toEqual(uniform(0));
    });
  });

  it('clamps values when the unit changes to %', () => {
    expect(fitUnit(uniform(150), '%')).toEqual(uniform(100));
  });

  it('has presets inside the range of their unit', () => {
    for (const preset of RADIUS_PRESETS) {
      expect(preset.corners.every(corner => corner.h <= RADIUS_MAX[preset.unit] && corner.v <= RADIUS_MAX[preset.unit])).toBeTrue();
    }
  });
});
