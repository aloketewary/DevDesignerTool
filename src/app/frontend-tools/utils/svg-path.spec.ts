import { formatCoordinate, minifyPath } from './svg-path';

describe('svg-path', () => {
  describe('formatCoordinate', () => {
    it('rounds, drops trailing zeros and the leading zero', () => {
      expect(formatCoordinate(1.23456, 2)).toBe('1.23');
      expect(formatCoordinate(2, 3)).toBe('2');
      expect(formatCoordinate(0.5, 3)).toBe('.5');
      expect(formatCoordinate(-0.25, 3)).toBe('-.25');
    });

    it('never returns -0', () => {
      expect(formatCoordinate(-0.0001, 2)).toBe('0');
    });
  });

  describe('minifyPath', () => {
    it('removes spaces around commands and rounds', () => {
      expect(minifyPath('M 10.0 20.5 L 30 40.123456 Z', 3)).toBe('M10 20.5L30 40.123Z');
    });

    it('drops the separator before a minus sign and before a second dot', () => {
      expect(minifyPath('M0,0L-5,-5', 3)).toBe('M0 0L-5-5');
      expect(minifyPath('M.5.5', 3)).toBe('M.5.5');
      expect(minifyPath('M1 .5', 3)).toBe('M1 .5');
    });

    it('repeats a command with its numbers instead of its letter, except moveto', () => {
      expect(minifyPath('M0 0 L1 1 L2 2 L3 3', 3)).toBe('M0 0L1 1 2 2 3 3');
      expect(minifyPath('M0 0 M1 1', 3)).toBe('M0 0M1 1');
    });

    it('turns the extra pairs after a moveto into linetos', () => {
      expect(minifyPath('M0 0 10 10 20 20', 3)).toBe('M0 0L10 10 20 20');
      expect(minifyPath('m1 2 3 4', 3)).toBe('m1 2l3 4');
    });

    it('reads arc flags written without separators', () => {
      expect(minifyPath('M0 0a1 1 0 011 1', 3)).toBe('M0 0a1 1 0 0 1 1 1');
      expect(minifyPath('M0 0A5 5 0 1 0 10 0', 3)).toBe('M0 0A5 5 0 1 0 10 0');
    });

    it('keeps closepath with no numbers', () => {
      expect(minifyPath('M0 0h5v5z', 3)).toBe('M0 0h5v5z');
    });

    it('gives the same shape: parsing the output again gives the same output', () => {
      const once = minifyPath('M 12 2 L 15.09 8.26 C 1 2, 3 4, 5 6 Q 1 1 2 2 S 3 3 4 4 T 5 5 Z', 2)!;
      expect(minifyPath(once, 2)).toBe(once);
    });

    it('returns null for data it cannot read', () => {
      for (const data of ['', 'M', 'M 1', 'X 1 2', '1 2 3', 'M 1 2 3', 'Mx y', 'Z 1']) {
        expect(minifyPath(data, 3)).withContext(data).toBeNull();
      }
    });
  });
});
