import { addStop, formatGradient, GRADIENT_PRESETS, gradientValue, GradientSpec, MAX_STOPS } from './gradient';

const spec: GradientSpec = {
  kind: 'linear', angle: 90, shape: 'circle', space: 'srgb',
  stops: [{ color: '#F97316', alpha: 1, position: 0 }, { color: '#6366F1', alpha: 1, position: 100 }],
};

describe('gradient', () => {
  it('writes a linear gradient', () => {
    expect(gradientValue(spec)).toBe('linear-gradient(90deg, #f97316 0%, #6366f1 100%)');
  });

  it('writes radial and conic gradients', () => {
    expect(gradientValue({ ...spec, kind: 'radial', shape: 'ellipse' })).toBe('radial-gradient(ellipse, #f97316 0%, #6366f1 100%)');
    expect(gradientValue({ ...spec, kind: 'conic', angle: 45 })).toBe('conic-gradient(from 45deg, #f97316 0%, #6366f1 100%)');
  });

  it('names the color space when it is not sRGB', () => {
    expect(gradientValue({ ...spec, space: 'oklch' })).toBe('linear-gradient(90deg in oklch, #f97316 0%, #6366f1 100%)');
    expect(gradientValue({ ...spec, kind: 'radial', space: 'oklch' })).toContain('radial-gradient(circle in oklch,');
  });

  it('writes stops in position order and keeps the order of equal positions', () => {
    const value = gradientValue({
      ...spec,
      stops: [{ color: '#0000FF', alpha: 1, position: 80 }, { color: '#FF0000', alpha: 0.5, position: 10 }, { color: '#00FF00', alpha: 1, position: 80 }],
    });
    expect(value).toBe('linear-gradient(90deg, rgba(255, 0, 0, 0.5) 10%, #0000ff 80%, #00ff00 80%)');
  });

  it('keeps angle and positions in range', () => {
    expect(gradientValue({ ...spec, angle: 720, stops: [{ color: '#000000', alpha: 1, position: -5 }, { color: '#FFFFFF', alpha: 1, position: 150 }] }))
      .toBe('linear-gradient(360deg, #000000 0%, #ffffff 100%)');
  });

  it('makes a Tailwind arbitrary value without spaces', () => {
    expect(formatGradient(spec, 'tailwind')).toBe('bg-[linear-gradient(90deg,#f97316_0%,#6366f1_100%)]');
    expect(formatGradient(spec, 'css')).toBe('background: linear-gradient(90deg, #f97316 0%, #6366f1 100%);');
  });

  describe('addStop', () => {
    it('adds a stop in the middle of the widest gap, in the color before it', () => {
      const stops = addStop([
        { color: '#111111', alpha: 1, position: 0 }, { color: '#222222', alpha: 1, position: 20 }, { color: '#333333', alpha: 1, position: 100 },
      ]);
      expect(stops.length).toBe(4);
      expect(stops[3]).toEqual({ color: '#222222', alpha: 1, position: 60 });
    });

    it('stops at the limit', () => {
      let stops = spec.stops;
      for (let i = 0; i < MAX_STOPS + 3; i++) {
        stops = addStop(stops);
      }
      expect(stops.length).toBe(MAX_STOPS);
    });
  });

  it('writes every preset', () => {
    for (const preset of GRADIENT_PRESETS) {
      expect(gradientValue(preset.spec)).toMatch(/^(linear|radial|conic)-gradient\(.+\)$/);
    }
  });
});
