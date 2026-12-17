import { FontsData } from '../models/fonts-data';
import { TextRole } from './flyer-layouts';

/** Width in px of the flyer at full size. Every flyer size and position is a percentage of this width. */
export const DESIGN_WIDTH = 560;

/** Root font size in px, used to show each size in rem. */
const ROOT_PX = 16;

/** Roles in the order the document lists them, largest first. */
export const ROLE_ORDER: readonly TextRole[] = ['display', 'heading', 'subheading', 'body', 'caption', 'button'];

/** The size scale of the preview document. Each role uses its entry in the flyer and in the details. */
export const TYPE_SCALE: Record<TextRole, { px: number; lineHeight: number }> = {
  display: { px: 56, lineHeight: 1 },
  heading: { px: 40, lineHeight: 1.1 },
  subheading: { px: 24, lineHeight: 1.3 },
  body: { px: 16, lineHeight: 1.5 },
  caption: { px: 12, lineHeight: 1.4 },
  button: { px: 14, lineHeight: 1.2 }
};

export function remOf(px: number): number {
  return px / ROOT_PX;
}

/** Standard character sets shown as specimens. They do not prove the font has every glyph. */
export const CHARACTER_SETS = {
  upper: 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z',
  lower: 'a b c d e f g h i j k l m n o p q r s t u v w x y z',
  numerals: '0 1 2 3 4 5 6 7 8 9',
  punctuation: '. , ; : ! ? \' " - ( ) [ ] { } @ # & % * / + ='
} as const;

/** Weights from the catalog variants, as numbers. `regular` is 400. Italic variants are not weights. */
export function fontWeights(font: FontsData): number[] {
  const weights = (font.variants ?? [])
    .filter(variant => !variant.includes('italic'))
    .map(variant => (variant === 'regular' ? 400 : Number(variant)))
    .filter(weight => Number.isFinite(weight));
  return [...new Set(weights)].sort((a, b) => a - b);
}
