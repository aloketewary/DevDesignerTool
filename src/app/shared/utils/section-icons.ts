const ICON_BY_SECTION: Readonly<Record<string, string>> = {
  icons: '@tui.shapes',
  fonts: '@tui.type',
  colors: '@tui.palette',
  palette: '@tui.swatch-book',
  ai: '@tui.sparkles',
  prompt: '@tui.sparkles',
  about: '@tui.book-open',
  kit: '@tui.package',
  frontend: '@tui.layout-template',
  devops: '@tui.server-cog',
  text: '@tui.text',
  json: '@tui.braces',
};

const DEFAULT_ICON = '@tui.layout-grid';

/** Taiga icon name for a main section, from its route href. */
export function sectionIcon(href: string): string {
  return ICON_BY_SECTION[href] ?? DEFAULT_ICON;
}
