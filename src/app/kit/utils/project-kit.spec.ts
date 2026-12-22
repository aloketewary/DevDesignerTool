import { generateScheme } from '../../colors/utils/palette-generator';
import {
  buildProjectKit, darkColorCss, fontshareUrl, fontsourceUrl, fontStylesheetUrls, googleFontsUrl, kitReadme, tailwindConfig, typographyCss,
  uprightWeights
} from './project-kit';

const scheme = generateScheme(() => 0.5, '#3340FF');
const font = { family: 'Open Sans', category: 'sans-serif', variants: ['regular', 'italic', '700', '700italic'] };

describe('project kit', () => {
  it('lists upright weights and skips italics', () => {
    expect(uprightWeights(['regular', 'italic', '700', '700italic', '300'])).toEqual([300, 400, 700]);
    expect(uprightWeights(['italic'])).toEqual([400]);
  });

  it('builds the Google Fonts URL with spaces as plus signs', () => {
    expect(googleFontsUrl('Open Sans', [400, 700])).toBe(
      'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap'
    );
  });

  it('imports the chosen font in the typography file', () => {
    const css = typographyCss(font);
    expect(css).toContain("@import url('https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap');");
    expect(css).toContain("--font-family-base: 'Open Sans', sans-serif;");
  });

  it('imports a Fontsource family one weight at a time', () => {
    const inter = { family: '0xProto', category: 'monospace', variants: ['regular', '700'], source: 'fontsource' as const, slug: '0xproto' };
    expect(fontsourceUrl('0xproto', 700)).toBe('https://cdn.jsdelivr.net/npm/@fontsource/0xproto/700.css');
    expect(typographyCss(inter)).toContain("@import url('https://cdn.jsdelivr.net/npm/@fontsource/0xproto/400.css');");
    expect(typographyCss(inter)).toContain("@import url('https://cdn.jsdelivr.net/npm/@fontsource/0xproto/700.css');");
    expect(kitReadme(scheme, inter)).toContain('from Fontsource (jsDelivr)');
  });

  it('imports a Fontshare family with one stylesheet', () => {
    const satoshi = { family: 'Satoshi', category: 'sans-serif', variants: ['regular', '700', '700italic'], source: 'fontshare' as const, slug: 'satoshi' };
    expect(fontshareUrl('satoshi', [400, 700])).toBe('https://api.fontshare.com/v2/css?f[]=satoshi@400,700&display=swap');
    expect(fontStylesheetUrls(satoshi)).toEqual(['https://api.fontshare.com/v2/css?f[]=satoshi@400,700&display=swap']);
    expect(kitReadme(scheme, satoshi)).toContain('from Fontshare');
  });

  it('falls back to Google Fonts when a non-Google record has no slug', () => {
    expect(fontStylesheetUrls({ ...font, source: 'fontshare' })).toEqual([googleFontsUrl('Open Sans', [400, 700])]);
  });

  it('uses system fonts and no import when no font is chosen', () => {
    const css = typographyCss(null);
    expect(css).not.toContain('@import');
    expect(css).toContain('--font-family-base: system-ui, sans-serif;');
  });

  it('adds the font to the Tailwind config only when a font is chosen', () => {
    expect(tailwindConfig(scheme, font)).toContain('"fontFamily"');
    expect(tailwindConfig(scheme, null)).not.toContain('"fontFamily"');
  });

  it('builds the five kit files with the color tokens inside', () => {
    const files = buildProjectKit(scheme, font);
    expect(files.map(file => file.path)).toEqual([
      'README.md',
      'tokens/colors.css',
      'tokens/colors.tokens.json',
      'tailwind.config.js',
      'styles/typography.css',
    ]);
    const css = files.find(file => file.path === 'tokens/colors.css')?.text ?? '';
    expect(css).toContain('--color-primary-500:');
    const tokens = JSON.parse(files.find(file => file.path === 'tokens/colors.tokens.json')?.text ?? '{}');
    expect(tokens.primary['500'].$type).toBe('color');
  });

  it('writes a dark block with only the variables that change', () => {
    const css = darkColorCss(scheme);
    expect(css.startsWith('.dark-theme {')).toBeTrue();
    expect(css).toContain('--color-background:');
    expect(css).not.toContain('--c-');
    const lightLine = buildProjectKit(scheme, font).find(file => file.path === 'tokens/colors.css')?.text ?? '';
    expect(lightLine).toContain('.dark-theme {');
  });
  describe('heading font', () => {
    const heading = { family: 'Playfair Display', category: 'serif', variants: ['regular', '700'] };
    it('loads both fonts and applies the heading font to h1 to h6', () => {
      const css = typographyCss(font, heading);
      expect(css).toContain('family=Open+Sans');
      expect(css).toContain('family=Playfair+Display');
      expect(css).toContain("--font-family-heading: 'Playfair Display', serif;");
      expect(css).toContain('h1, h2, h3, h4, h5, h6 {\n  font-family: var(--font-family-heading);');
    });
    it('writes no heading rules without a heading font', () => {
      expect(typographyCss(font)).not.toContain('heading');
    });
    it('adds a font-heading family to the Tailwind config next to sans', () => {
      const config = tailwindConfig(scheme, font, heading);
      expect(config).toContain('"heading": [\n          "Playfair Display",\n          "serif"');
      expect(config).toContain('"sans"');
    });
    it('mentions the heading font in the README and ships it in the kit', () => {
      expect(kitReadme(scheme, font, heading)).toContain('Headings use Playfair Display');
      const files = buildProjectKit(scheme, font, heading);
      expect(files.find(file => file.path === 'styles/typography.css')?.text).toContain('--font-family-heading');
    });
  });
  describe('icons', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';
    const star = { id: 'lucide:star', name: 'star', libraryName: 'Lucide', svg, exportable: true };
    const locked = { id: 'fa6-solid:home', name: 'home', libraryName: 'Font Awesome 6', svg, exportable: false };

    it('adds one SVG per exportable icon and a notice naming the libraries', () => {
      const files = buildProjectKit(scheme, font, null, [star, locked]);
      expect(files.map(file => file.path).filter(path => path.startsWith('icons/'))).toEqual(['icons/lucide-star.svg', 'icons/NOTICE.txt']);
      expect(files.find(file => file.path === 'icons/NOTICE.txt')?.text).toContain('- Lucide');
      expect(files.find(file => file.path === 'icons/NOTICE.txt')?.text).not.toContain('Font Awesome');
      expect(files.find(file => file.path === 'README.md')?.text).toContain('`icons/`');
    });

    it('adds no icons folder when none can be exported', () => {
      expect(buildProjectKit(scheme, font, null, [locked]).some(file => file.path.startsWith('icons/'))).toBeFalse();
      expect(buildProjectKit(scheme, font).some(file => file.path.startsWith('icons/'))).toBeFalse();
    });
  });
});
