import { FontsData } from '../models/fonts-data';
import {
  canDownloadFiles, downloadVariants, embedSnippets, fontFileName, fontFileUrl, fontNotice, officialPageUrl
} from './font-download';

const inter = {
  family: 'Open Sans',
  category: 'sans-serif',
  variants: ['700', 'italic', 'regular', '700italic'],
  files: { regular: 'https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-400-normal.woff2' },
  source: 'google',
  slug: 'open-sans',
  license: 'OFL-1.1'
} as unknown as FontsData;
const satoshi = {
  family: 'Satoshi', category: 'sans-serif', variants: ['regular', '700'], files: { regular: 'https://cdn.fontshare.com/wf/a/b/c.woff2' },
  source: 'fontshare', slug: 'satoshi', license: 'ITF Free Font License'
} as unknown as FontsData;

describe('font download', () => {
  it('lists upright styles first, then italics, each by weight', () => {
    expect(downloadVariants(inter).map(entry => entry.label)).toEqual(['400', '700', '400 italic', '700 italic']);
  });

  it('builds jsDelivr file URLs from the catalog subset', () => {
    const [regular, , italic] = downloadVariants(inter);
    expect(fontFileUrl(inter, regular, 'ttf')).toBe('https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-400-normal.ttf');
    expect(fontFileUrl(inter, italic, 'woff2')).toBe('https://cdn.jsdelivr.net/fontsource/fonts/open-sans@latest/latin-400-italic.woff2');
    expect(fontFileName(inter, italic, 'woff2')).toBe('OpenSans-400Italic.woff2');
  });

  it('does not fetch Fontshare files and links to its page instead', () => {
    expect(canDownloadFiles(satoshi)).toBeFalse();
    expect(fontFileUrl(satoshi, downloadVariants(satoshi)[0], 'woff2')).toBeNull();
    expect(officialPageUrl(satoshi)).toBe('https://www.fontshare.com/fonts/satoshi');
    expect(officialPageUrl(inter)).toBe('https://fonts.google.com/specimen/Open+Sans');
  });

  it('keeps license and source in the notice', () => {
    expect(fontNotice(inter)).toContain('License: OFL-1.1');
    expect(fontNotice(inter)).toContain('Source: Google Fonts');
  });

  it('builds embed snippets, with npm only for Fontsource-packaged families', () => {
    expect(embedSnippets(inter).map(item => item.id)).toEqual(['link', 'import', 'css', 'npm']);
    expect(embedSnippets(inter)[0].code).toContain('fonts.googleapis.com/css2?family=Open+Sans');
    expect(embedSnippets(satoshi).map(item => item.id)).toEqual(['link', 'import', 'css']);
    expect(embedSnippets(inter)[3].code).toContain('npm install @fontsource/open-sans');
  });
});
