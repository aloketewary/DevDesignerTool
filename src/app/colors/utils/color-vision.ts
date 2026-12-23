import { differenceCiede2000, parse } from 'culori';
import { hexToRgb, type Rgb } from './color-utils';

export type VisionKind = 'normal' | 'protan' | 'deutan' | 'tritan' | 'achroma';

export interface VisionInfo {
  readonly id: VisionKind;
  /** The complete form, such as protanopia. */
  readonly full: string;
  /** The milder form, such as protanomaly. */
  readonly partial: string;
  readonly note: string;
}

export const VISIONS: readonly VisionInfo[] = [
  { id: 'normal', full: 'Normal vision', partial: 'Normal vision', note: 'How most people see the colors.' },
  { id: 'protan', full: 'Protanopia', partial: 'Protanomaly', note: 'Red looks darker and muddier. Protan types together affect roughly 2% of men.' },
  { id: 'deutan', full: 'Deuteranopia', partial: 'Deuteranomaly', note: 'Red and green blur together. The most common type, roughly 6% of men.' },
  { id: 'tritan', full: 'Tritanopia', partial: 'Tritanomaly', note: 'Blue and yellow blur together. Rare, well under 1%.' },
  { id: 'achroma', full: 'Achromatopsia', partial: 'Achromatopsia', note: 'No color at all, only light and dark. Very rare. Severity does not apply.' },
];

type Matrix = readonly [number, number, number, number, number, number, number, number, number];

/** Machado, Oliveira and Fernandes (2009) matrices for complete dichromacy, applied to linear RGB. */
const COMPLETE: Readonly<Record<Exclude<VisionKind, 'normal'>, Matrix>> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
  achroma: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
};

const IDENTITY: Matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** The name for a kind at a severity: 1 is the complete form (protanopia), less is the milder one (protanomaly). */
export function visionLabel(kind: VisionKind, severity: number): string {
  const info = VISIONS.find(item => item.id === kind)!;
  return severity >= 1 || kind === 'achroma' || kind === 'normal' ? info.full : `${info.partial} (${Math.round(severity * 100)}%)`;
}

/** Normal vision at 0 and the complete form at 1. In between the matrices are blended, which is how milder types are approximated. */
export function visionMatrix(kind: VisionKind, severity: number): Matrix {
  if (kind === 'normal') {
    return IDENTITY;
  }
  const amount = kind === 'achroma' ? 1 : Math.min(1, Math.max(0, severity));
  const complete = COMPLETE[kind];
  return complete.map((value, index) => IDENTITY[index] * (1 - amount) + value * amount) as unknown as Matrix;
}

const TO_LINEAR = Float64Array.from({ length: 256 }, (_, value) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function toSrgb(linear: number): number {
  const c = Math.min(1, Math.max(0, linear));
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
}

function apply(matrix: Matrix, r: number, g: number, b: number): Rgb {
  const lr = TO_LINEAR[r];
  const lg = TO_LINEAR[g];
  const lb = TO_LINEAR[b];
  return [
    toSrgb(matrix[0] * lr + matrix[1] * lg + matrix[2] * lb),
    toSrgb(matrix[3] * lr + matrix[4] * lg + matrix[5] * lb),
    toSrgb(matrix[6] * lr + matrix[7] * lg + matrix[8] * lb),
  ];
}

export function simulateRgb(rgb: Rgb, kind: VisionKind, severity = 1): Rgb {
  return kind === 'normal' ? rgb : apply(visionMatrix(kind, severity), rgb[0], rgb[1], rgb[2]);
}

export function rgbToHex(rgb: Rgb): string {
  return `#${rgb.map(part => part.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** A color as someone with this vision sees it. Returns the input for anything that is not `#RGB` or `#RRGGBB`. */
export function simulateHex(hex: string, kind: VisionKind, severity = 1): string {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToHex(simulateRgb(rgb, kind, severity)) : hex;
}

/** The RGBA bytes of an image as this vision sees them. Alpha is kept. The input is not changed. */
export function simulateImageData(data: Uint8ClampedArray, kind: VisionKind, severity = 1): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  if (kind === 'normal') {
    return out;
  }
  const matrix = visionMatrix(kind, severity);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = apply(matrix, data[i], data[i + 1], data[i + 2]);
    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
  }
  return out;
}

/** CIEDE2000 distance between two colors. Under about 2 nobody can tell them apart, under about 10 they are easy to confuse. */
export function colorDifference(a: string, b: string): number {
  const first = parse(a);
  const second = parse(b);
  return first && second ? differenceCiede2000()(first, second) : 0;
}
