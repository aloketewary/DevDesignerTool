import {
  colorDifference, rgbToHex, simulateHex, simulateImageData, simulateRgb, visionLabel, visionMatrix, VISIONS,
} from './color-vision';

const near = (actual: readonly number[], expected: readonly number[], tolerance = 1) =>
  expected.forEach((value, index) => expect(Math.abs(actual[index] - value)).withContext(`channel ${index}: ${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance));

describe('color-vision', () => {
  it('lists normal vision first and every type once', () => {
    expect(VISIONS.map(item => item.id)).toEqual(['normal', 'protan', 'deutan', 'tritan', 'achroma']);
  });

  describe('visionMatrix', () => {
    it('is the identity at severity 0 and for normal vision', () => {
      expect(visionMatrix('protan', 0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      expect(visionMatrix('normal', 1)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    });

    it('keeps every row summing to 1, so white and grays stay as they are', () => {
      for (const kind of ['protan', 'deutan', 'tritan', 'achroma'] as const) {
        for (const severity of [0.3, 1]) {
          const m = visionMatrix(kind, severity);
          for (const row of [0, 3, 6]) {
            expect(m[row] + m[row + 1] + m[row + 2]).withContext(`${kind} ${severity}`).toBeCloseTo(1, 5);
          }
        }
      }
    });

    it('blends halfway at severity 0.5', () => {
      expect(visionMatrix('protan', 0.5)[0]).toBeCloseTo((1 + 0.152286) / 2, 6);
    });

    it('ignores severity for achromatopsia', () => {
      expect(visionMatrix('achroma', 0.2)).toEqual(visionMatrix('achroma', 1));
    });
  });

  describe('simulateRgb', () => {
    it('leaves white, black and grays alone for every type', () => {
      for (const kind of ['protan', 'deutan', 'tritan', 'achroma'] as const) {
        near(simulateRgb([255, 255, 255], kind), [255, 255, 255]);
        near(simulateRgb([0, 0, 0], kind), [0, 0, 0]);
        near(simulateRgb([128, 128, 128], kind), [128, 128, 128]);
      }
    });

    it('returns the same color for normal vision', () => {
      expect(simulateRgb([10, 200, 30], 'normal')).toEqual([10, 200, 30]);
    });

    it('makes pure red dark and muddy for protanopia', () => {
      near(simulateRgb([255, 0, 0], 'protan'), [109, 95, 0], 2);
    });

    it('turns every color into the same gray for achromatopsia, by luminance', () => {
      near(simulateRgb([255, 0, 0], 'achroma'), [127, 127, 127], 1);
      const [r, g, b] = simulateRgb([20, 180, 90], 'achroma');
      expect(r).toBe(g);
      expect(g).toBe(b);
    });

    it('brings red and green closer for deuteranopia than for normal vision', () => {
      const red = '#D32F2F';
      const green = '#388E3C';
      expect(colorDifference(simulateHex(red, 'deutan'), simulateHex(green, 'deutan'))).toBeLessThan(colorDifference(red, green) / 2);
    });

    it('is milder at a lower severity', () => {
      const complete = simulateRgb([255, 0, 0], 'deutan', 1);
      const mild = simulateRgb([255, 0, 0], 'deutan', 0.3);
      expect(Math.abs(mild[0] - 255)).toBeLessThan(Math.abs(complete[0] - 255));
    });

    it('stays inside 0 to 255', () => {
      for (const kind of ['protan', 'deutan', 'tritan'] as const) {
        for (const color of [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]] as const) {
          expect(simulateRgb([...color], kind).every(value => value >= 0 && value <= 255)).toBeTrue();
        }
      }
    });
  });

  it('writes hex in capitals and returns text it cannot read unchanged', () => {
    expect(rgbToHex([255, 204, 0])).toBe('#FFCC00');
    expect(simulateHex('#FFFFFF', 'deutan')).toBe('#FFFFFF');
    expect(simulateHex('#fff', 'protan')).toBe('#FFFFFF');
    expect(simulateHex('nope', 'protan')).toBe('nope');
  });

  describe('simulateImageData', () => {
    it('changes color channels, keeps alpha and does not touch the input', () => {
      const input = new Uint8ClampedArray([255, 0, 0, 128, 0, 255, 0, 255]);
      const copy = Array.from(input);
      const out = simulateImageData(input, 'protan');
      expect(Array.from(input)).toEqual(copy);
      expect(out[3]).toBe(128);
      expect(out[7]).toBe(255);
      near(Array.from(out.slice(0, 3)), [109, 95, 0], 2);
    });

    it('returns a copy for normal vision', () => {
      const input = new Uint8ClampedArray([1, 2, 3, 4]);
      const out = simulateImageData(input, 'normal');
      expect(Array.from(out)).toEqual([1, 2, 3, 4]);
      expect(out).not.toBe(input);
    });

    it('matches simulateRgb pixel by pixel', () => {
      const out = simulateImageData(new Uint8ClampedArray([50, 100, 150, 255]), 'tritan', 0.7);
      expect(Array.from(out.slice(0, 3))).toEqual(simulateRgb([50, 100, 150], 'tritan', 0.7));
    });
  });

  it('names the complete and the milder forms', () => {
    expect(visionLabel('protan', 1)).toBe('Protanopia');
    expect(visionLabel('deutan', 0.6)).toBe('Deuteranomaly (60%)');
    expect(visionLabel('achroma', 0.2)).toBe('Achromatopsia');
    expect(visionLabel('normal', 0.2)).toBe('Normal vision');
  });

  describe('colorDifference', () => {
    it('is 0 for the same color and large for opposites', () => {
      expect(colorDifference('#336699', '#336699')).toBe(0);
      expect(colorDifference('#000000', '#FFFFFF')).toBeGreaterThan(90);
    });
  });
});
