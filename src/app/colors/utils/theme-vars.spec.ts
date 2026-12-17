import { generateScheme } from './palette-generator';
import { themeStyle, themeVariables } from './theme-vars';

describe('theme variables', () => {
  const scheme = generateScheme(() => 0.4);

  it('maps the 500 shade to the short family name and every shade to a step name', () => {
    const vars = themeVariables(scheme);
    const primary500 = scheme.families[0].shades.find(shade => shade.step === 500)?.hex;
    expect(vars['--c-primary']).toBe(primary500 as string);
    expect(vars['--c-primary-500']).toBe(primary500 as string);
    expect(vars['--c-error-50']).toBeDefined();
  });

  it('maps every role to a --c- name', () => {
    const vars = themeVariables(scheme);
    expect(vars['--c-text-primary']).toBe(scheme.roles.find(role => role.name === 'text-primary')?.hex as string);
    expect(vars['--c-primary-hover']).toBeDefined();
    expect(vars['--c-danger']).toBeDefined();
  });

  it('builds an inline style string of hex values only', () => {
    const style = themeStyle(scheme);
    expect(style).toContain('--c-primary: #');
    expect(style).toMatch(/^(--c-[a-z0-9-]+: #[0-9A-F]{6}(; )?)+$/);
  });

  it('uses dark surfaces and light text in dark mode', () => {
    const vars = themeVariables(scheme, 'dark');
    const neutral = (step: number) => scheme.families.find(scale => scale.name === 'Neutral')?.shades.find(shade => shade.step === step)?.hex;
    expect(vars['--c-background']).toBe(neutral(900) as string);
    expect(vars['--c-surface']).toBe(neutral(800) as string);
    expect(vars['--c-text-primary']).toBe(neutral(50) as string);
    expect(themeVariables(scheme, 'light')['--c-background']).toBe(neutral(50) as string);
  });

  it('keeps brand shades unchanged in dark mode', () => {
    const light = themeVariables(scheme, 'light');
    const dark = themeVariables(scheme, 'dark');
    expect(dark['--c-primary-500']).toBe(light['--c-primary-500']);
    expect(dark['--c-primary-300']).toBe(light['--c-primary-300']);
  });
});

