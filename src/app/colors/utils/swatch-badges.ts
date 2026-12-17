import type { ContrastBadge } from '../models/colors.model';
import { contrastRatio, type Rgb, wcagLevel } from './color-utils';

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

/** White and black text contrast on a swatch, for showing text legibility next to a color. */
export function swatchBadges(rgb: Rgb): ContrastBadge[] {
  return [contrastBadge('White text', '#ffffff', rgb, WHITE), contrastBadge('Black text', '#000000', rgb, BLACK)];
}

function contrastBadge(label: string, textColor: string, rgb: Rgb, text: Rgb): ContrastBadge {
  const ratio = contrastRatio(rgb, text);
  return { label, textColor, ratio: `${ratio.toFixed(2)}:1`, level: wcagLevel(ratio) };
}
