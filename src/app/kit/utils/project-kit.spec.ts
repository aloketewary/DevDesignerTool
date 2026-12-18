import { generateScheme } from '../../colors/utils/palette-generator';
import { buildProjectKit, darkColorCss, googleFontsUrl, tailwindConfig, typographyCss, uprightWeights } from './project-kit';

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
});
