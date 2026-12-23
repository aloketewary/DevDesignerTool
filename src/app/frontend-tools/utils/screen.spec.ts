import { cssViewport, densityBucket, PAPER_SIZES, pixelsPerInch, printSize, viewportConvert } from './screen';

describe('screen', () => {
  describe('viewportConvert', () => {
    const viewport = { width: 1440, height: 900 };

    it('converts px to every viewport unit', () => {
      const result = viewportConvert(144, 'px', viewport);
      expect(result.vw).toBeCloseTo(10, 10);
      expect(result.vh).toBeCloseTo(16, 10);
      expect(result.vmin).toBeCloseTo(16, 10);
      expect(result.vmax).toBeCloseTo(10, 10);
    });

    it('converts from vw and back', () => {
      expect(viewportConvert(50, 'vw', viewport).px).toBeCloseTo(720, 8);
      expect(viewportConvert(50, 'vw', viewport).vh).toBeCloseTo(80, 8);
    });

    it('swaps vmin and vmax in portrait', () => {
      const result = viewportConvert(100, 'px', { width: 390, height: 844 });
      expect(result.vmin).toBeCloseTo((100 / 390) * 100, 10);
      expect(result.vmax).toBeCloseTo((100 / 844) * 100, 10);
    });
  });

  describe('pixelsPerInch', () => {
    it('divides the diagonal in pixels by the diagonal in inches', () => {
      expect(pixelsPerInch(1920, 1080, 24)).toBeCloseTo(91.79, 2);
      expect(pixelsPerInch(2532, 1170, 6.1)).toBeCloseTo(457.3, 1);
    });

    it('refuses zero and missing values', () => {
      expect(pixelsPerInch(1920, 1080, 0)).toBeNull();
      expect(pixelsPerInch(NaN, 1080, 24)).toBeNull();
    });
  });

  it('divides device pixels by the ratio for the CSS viewport', () => {
    expect(cssViewport(2532, 1170, 3)).toEqual({ width: 844, height: 390 });
    expect(cssViewport(2560, 1600, 2)).toEqual({ width: 1280, height: 800 });
    expect(cssViewport(100, 100, 0)).toBeNull();
  });

  describe('densityBucket', () => {
    it('names the exact Android bucket and the iOS scale', () => {
      expect(densityBucket(3)).toEqual({ android: 'xxhdpi', androidScale: 3, exact: true, ios: '@3x' });
      expect(densityBucket(1.5)).toEqual({ android: 'hdpi', androidScale: 1.5, exact: true, ios: null });
    });

    it('picks the nearest bucket for other ratios', () => {
      expect(densityBucket(2.75)).toEqual({ android: 'xxhdpi', androidScale: 3, exact: false, ios: null });
      expect(densityBucket(1)?.ios).toBe('@1x');
    });

    it('refuses zero', () => {
      expect(densityBucket(0)).toBeNull();
    });
  });

  describe('printSize', () => {
    it('gives the pixels of an A4 page at 300 DPI', () => {
      const a4 = PAPER_SIZES.find(paper => paper.id === 'a4')!;
      expect(printSize(a4.widthMm, a4.heightMm, 300)).toEqual({ width: 2480, height: 3508, widthInches: 8.27, heightInches: 11.69 });
    });

    it('gives a 4 x 6 inch photo at 300 DPI as 1200 by 1800', () => {
      const photo = PAPER_SIZES.find(paper => paper.id === 'photo')!;
      expect(printSize(photo.widthMm, photo.heightMm, 300)).toEqual(jasmine.objectContaining({ width: 1200, height: 1800 }));
    });

    it('refuses a missing size', () => {
      expect(printSize(210, 0, 300)).toBeNull();
    });
  });
});
