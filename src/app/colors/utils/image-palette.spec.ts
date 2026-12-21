import { extractPalette } from './image-palette';

function solid(rgb: [number, number, number], pixels: number, alpha = 255): number[] {
  return Array.from({ length: pixels }).flatMap(() => [...rgb, alpha]);
}

describe('extractPalette', () => {
  it('returns the most prominent colors first', () => {
    const data = [...solid([200, 30, 30], 60), ...solid([30, 30, 200], 30), ...solid([30, 200, 30], 10)];
    expect(extractPalette(data)).toEqual(['#C81E1E', '#1E1EC8', '#1EC81E']);
  });

  it('ranks a saturated brand color above a larger white background', () => {
    const data = [...solid([255, 255, 255], 100), ...solid([230, 40, 20], 70)];
    expect(extractPalette(data)[0]).toBe('#E62814');
  });

  it('skips transparent pixels', () => {
    const data = [...solid([255, 0, 0], 500, 0), ...solid([0, 0, 255], 5)];
    expect(extractPalette(data)).toEqual(['#0000FF']);
  });

  it('merges near-identical colors into one pick', () => {
    const data = [...solid([200, 30, 30], 20), ...solid([204, 33, 31], 20)];
    expect(extractPalette(data).length).toBe(1);
  });

  it('limits the result to the requested count', () => {
    const data = [0, 60, 120, 180, 240].flatMap(value => solid([value, 255 - value, (value * 2) % 256], 10));
    expect(extractPalette(data, 3).length).toBe(3);
  });

  it('returns nothing for an empty or fully transparent image', () => {
    expect(extractPalette([])).toEqual([]);
    expect(extractPalette(solid([1, 2, 3], 10, 0))).toEqual([]);
  });
});
