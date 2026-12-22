import { DEFAULT_SCALE, fluidClamp, fluidError, fluidScale, fluidWarning, scaleCss, sizeAt } from './fluid-type';

const base = { minSize: 16, maxSize: 20, minViewport: 320, maxViewport: 1280, root: 16 };

describe('fluid-type', () => {
  it('builds the clamp for a size that grows with the viewport', () => {
    // The line rises 4px over 960px, which is 0.4167vw, and sits 14.6667px (0.9167rem) above zero at a 0px viewport.
    expect(fluidClamp(base)).toBe('clamp(1rem, 0.4167vw + 0.9167rem, 1.25rem)');
  });

  it('uses the root size for rem', () => {
    expect(fluidClamp({ ...base, root: 10 })).toBe('clamp(1.6rem, 0.4167vw + 1.4667rem, 2rem)');
  });

  it('returns a plain size when both ends match', () => {
    expect(fluidClamp({ ...base, maxSize: 16 })).toBe('1rem');
  });

  it('drops the rem part when it is zero and writes a minus for a negative one', () => {
    expect(fluidClamp({ minSize: 16, maxSize: 32, minViewport: 400, maxViewport: 800, root: 16 })).toBe('clamp(1rem, 4vw, 2rem)');
    expect(fluidClamp({ minSize: 16, maxSize: 48, minViewport: 100, maxViewport: 500, root: 16 })).toContain('8vw + 0.5rem');
    expect(fluidClamp({ minSize: 16, maxSize: 48, minViewport: 400, maxViewport: 500, root: 16 })).toContain('32vw - 7rem');
  });

  it('puts the smaller size first when the text shrinks', () => {
    expect(fluidClamp({ ...base, minSize: 20, maxSize: 16 })).toBe('clamp(1rem, -0.4167vw + 1.3333rem, 1.25rem)');
  });

  it('resolves the size at a viewport and holds it at the ends', () => {
    expect(sizeAt(base, 320)).toBe(16);
    expect(sizeAt(base, 800)).toBe(18);
    expect(sizeAt(base, 100)).toBe(16);
    expect(sizeAt(base, 3000)).toBe(20);
    expect(sizeAt({ ...base, minSize: 20, maxSize: 16 }, 800)).toBe(18);
  });

  describe('validation', () => {
    it('accepts the defaults', () => {
      expect(fluidError(DEFAULT_SCALE)).toBeNull();
    });

    it('rejects zero, negative and non-numbers', () => {
      expect(fluidError({ ...base, minSize: 0 })).toContain('above 0');
      expect(fluidError({ ...base, root: NaN })).toContain('above 0');
    });

    it('rejects a maximum viewport that is not wider', () => {
      expect(fluidError({ ...base, maxViewport: 320 })).toContain('wider');
    });

    it('warns when text grows past 2.5 times', () => {
      expect(fluidWarning(base)).toBeNull();
      expect(fluidWarning({ ...base, maxSize: 41 })).toContain('WCAG 1.4.4');
    });
  });

  describe('fluidScale', () => {
    const steps = fluidScale(DEFAULT_SCALE);

    it('makes step 0 the base clamp', () => {
      const zero = steps.find(item => item.step === 0)!;
      expect(zero.clamp).toBe(fluidClamp(base));
      expect(zero.name).toBe('--step-0');
    });

    it('applies the ratio at each end', () => {
      const one = steps.find(item => item.step === 1)!;
      expect(one.minSize).toBe(19.2);
      expect(one.maxSize).toBe(25);
      expect(steps.find(item => item.step === -1)!.name).toBe('--step--1');
    });

    it('writes custom properties on :root', () => {
      const css = scaleCss(steps);
      expect(css.startsWith(':root {\n  --step--2: clamp(')).toBeTrue();
      expect(css.split('\n').length).toBe(steps.length + 2);
    });
  });
});
