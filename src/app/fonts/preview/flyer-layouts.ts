/**
 * Flyer layouts for the font preview. The sheet is 100 units wide and 125 units tall (4:5). Every
 * position and size is in those units, which the template writes as `cqw` so the sheet scales with
 * its width.
 */

export type TextRole = 'display' | 'heading' | 'subheading' | 'body' | 'caption' | 'button';
export type ShapeKind = 'circle' | 'arch' | 'rect' | 'pill';
/** Shape fill, mapped to a color variable by the stylesheet. */
export type FillTone = 'primary' | 'secondary' | 'accent' | 'surface' | 'ink';

export interface TextBlock {
  kind: 'text';
  role: TextRole;
  x: number;
  y: number;
  w: number;
  align: 'start' | 'center' | 'end';
}

export interface ShapeBlock {
  kind: 'shape';
  shape: ShapeKind;
  fill: FillTone;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type FlyerBlock = TextBlock | ShapeBlock;

export interface FlyerLayout {
  id: string;
  /** Translation key for the layout name. */
  nameKey: string;
  blocks: readonly FlyerBlock[];
}

/** Translation key for the sample copy of each role. Every layout places all six roles. */
export const SAMPLE_KEY: Record<TextRole, string> = {
  display: 'FONTS_PREVIEW.SAMPLE.DISPLAY',
  heading: 'FONTS_PREVIEW.SAMPLE.HEADING',
  subheading: 'FONTS_PREVIEW.SAMPLE.SUBHEADING',
  body: 'FONTS_PREVIEW.SAMPLE.BODY',
  caption: 'FONTS_PREVIEW.SAMPLE.CAPTION',
  button: 'FONTS_PREVIEW.SAMPLE.BUTTON'
};

const text = (role: TextRole, x: number, y: number, w: number, align: TextBlock['align'] = 'start'): TextBlock =>
  ({ kind: 'text', role, x, y, w, align });

const shape = (shapeKind: ShapeKind, fill: FillTone, x: number, y: number, w: number, h: number): ShapeBlock =>
  ({ kind: 'shape', shape: shapeKind, fill, x, y, w, h });

export const FLYER_LAYOUTS: readonly FlyerLayout[] = [
  {
    id: 'poster',
    nameKey: 'FONTS_PREVIEW.LAYOUT.POSTER',
    blocks: [
      shape('circle', 'primary', 40, -10, 70, 70),
      shape('rect', 'secondary', 0, 88, 100, 37),
      shape('circle', 'accent', 76, 96, 20, 20),
      text('display', 6, 8, 34),
      text('heading', 6, 44, 88),
      text('subheading', 6, 56, 70),
      text('body', 6, 70, 60),
      text('button', 6, 96, 34, 'center'),
      text('caption', 6, 114, 60)
    ]
  },
  {
    id: 'split',
    nameKey: 'FONTS_PREVIEW.LAYOUT.SPLIT',
    blocks: [
      shape('arch', 'primary', 0, 0, 42, 125),
      shape('circle', 'accent', 26, 92, 28, 28),
      shape('pill', 'surface', 10, 112, 22, 6),
      text('display', 50, 6, 46),
      text('heading', 50, 38, 46),
      text('subheading', 50, 56, 46),
      text('body', 50, 74, 46),
      text('button', 50, 96, 30, 'center'),
      text('caption', 50, 112, 46)
    ]
  },
  {
    id: 'centered',
    nameKey: 'FONTS_PREVIEW.LAYOUT.CENTERED',
    blocks: [
      shape('circle', 'secondary', 14, 14, 72, 72),
      shape('pill', 'accent', 6, 6, 22, 6),
      shape('rect', 'surface', 70, 104, 24, 16),
      text('display', 5, 30, 90, 'center'),
      text('heading', 10, 62, 80, 'center'),
      text('subheading', 14, 72, 72, 'center'),
      text('body', 18, 84, 64, 'center'),
      text('button', 36, 100, 28, 'center'),
      text('caption', 10, 114, 80, 'center')
    ]
  },
  {
    id: 'editorial',
    nameKey: 'FONTS_PREVIEW.LAYOUT.EDITORIAL',
    blocks: [
      shape('rect', 'primary', 6, 6, 56, 54),
      shape('pill', 'accent', 68, 6, 26, 24),
      shape('circle', 'surface', 68, 36, 26, 24),
      text('display', 6, 66, 88),
      text('heading', 6, 80, 88),
      text('subheading', 6, 90, 44),
      text('body', 56, 90, 38),
      text('button', 6, 110, 30, 'center'),
      text('caption', 6, 119, 88)
    ]
  }
];
