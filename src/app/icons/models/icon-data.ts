export class IconData {
    name: string;
    key: string;
    icons: Array<IconsProperty>;
}
export class IconsProperty {
    codepoint: string;
    group_id: string;
    id: string;
    ligature: string;
    name: string;
    keywords: Array<string>;
    /** Complete `<svg>` markup, present for the svg collections only. */
    svg?: string;
}
/**
 * One collection in the picker. `format` picks how icons are drawn:
 * `ligature` for the Material font, `fa` for Font Awesome classes, `svg` for inline SVG.
 * `data` is the URL of the collection's JSON.
 */
export class IconsList {
    name: string;
    desc: string;
    author: string;
    icon: string;
    for: string;
    format: 'ligature' | 'fa' | 'svg';
    data: string;
}
