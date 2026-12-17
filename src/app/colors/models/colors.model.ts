export class ColorsModel {
  color: string;
  variations: Array<ColorVariation>;

  constructor() {
    this.variations = new Array<ColorVariation>(0);
  }
}

/** WCAG contrast of one text color (white or black) on a swatch. */
export interface ContrastBadge {
  label: string;
  textColor: string;
  /** Formatted ratio, for example `7.50:1`. */
  ratio: string;
  level: 'AAA' | 'AA' | 'AA Large' | 'Fail';
}

export class ColorVariation {
  color: string;
  /** True for the base shade (300) of each family. */
  isPrimary: boolean;
  weight: number;
  hex: string;

  /** Set at load time: true when light text is more readable on this color. */
  isDark?: boolean;
  /** Set at load time: step name such as `P300`, using the family's first letter. */
  label?: string;
  /** Set at load time: `rgb(r, g, b)` for display. */
  rgbText?: string;
  /** Set at load time: white and black text contrast on this color. */
  badges?: ContrastBadge[];

  constructor(_color?: string, _isPrimary?: boolean, _weight?: number, _hex?: string) {
    this.color = _color;
    this.isPrimary = _isPrimary;
    this.weight = _weight;
    this.hex = _hex;
  }
}
