export class ColorsModel {
  color: string;
  variations: Array<ColorVariation>;
  constructor() {
    this.variations = new Array<ColorVariation>(0);
  }
}

export class ColorVariation {
  color: string;
  isPrimary: boolean;
  weight: number;
  hex: string;
  /** Set at load time: true when light text is more readable on this color. */
  isDark?: boolean;
  constructor(_color?: string, _isPrimary?: boolean, _weight?: number, _hex?: string) {
    this.color = _color;
    this.isPrimary = _isPrimary;
    this.weight = _weight;
    this.hex = _hex;
  }
}
