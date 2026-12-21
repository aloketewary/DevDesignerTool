import { Rgb } from './color-utils';

/** Longest side, in pixels, an image is scaled to before its colors are counted. */
export const SAMPLE_SIZE = 96;
const LEVELS_SHIFT = 3;
const MIN_ALPHA = 128;
const MIN_DISTANCE = 48;

interface Bucket {
  count: number;
  r: number;
  g: number;
  b: number;
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function saturation([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
}

function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Picks the dominant colors of an RGBA pixel buffer, most prominent first. Pixels are grouped into 32 levels per
 * channel and each group is ranked by how many pixels it holds, weighted toward saturated colors so a logo's brand
 * color outranks a large grey or white background. Colors closer than a fixed distance to an earlier pick are skipped
 * so the result is a spread of different colors. Transparent pixels are ignored.
 */
export function extractPalette(pixels: ArrayLike<number>, count = 6): string[] {
  const buckets = new Map<number, Bucket>();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < MIN_ALPHA) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const key = ((r >> LEVELS_SHIFT) << 10) | ((g >> LEVELS_SHIFT) << 5) | (b >> LEVELS_SHIFT);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count++;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }
  const ranked = [...buckets.values()]
    .map(bucket => {
      const rgb: Rgb = [Math.round(bucket.r / bucket.count), Math.round(bucket.g / bucket.count), Math.round(bucket.b / bucket.count)];
      return { rgb, score: bucket.count * (0.35 + saturation(rgb)) };
    })
    .sort((a, b) => b.score - a.score);
  const picked: Rgb[] = [];
  for (const { rgb } of ranked) {
    if (picked.every(other => distance(rgb, other) >= MIN_DISTANCE)) {
      picked.push(rgb);
      if (picked.length === count) break;
    }
  }
  return picked.map(toHex);
}

/** Reads an image file into RGBA pixels at a reduced size. Rejects when the browser cannot decode the file. */
export async function readImagePixels(file: Blob, size = SAMPLE_SIZE): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas is not available');
    context.drawImage(bitmap, 0, 0, width, height);
    return context.getImageData(0, 0, width, height).data;
  } finally {
    bitmap.close();
  }
}
