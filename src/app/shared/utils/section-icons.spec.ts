import { sectionIcon } from './section-icons';

describe('sectionIcon', () => {
  it('gives each main section its own icon', () => {
    const icons = ['icons', 'fonts', 'colors', 'palette', 'prompt', 'kit', 'json', 'text', 'about'].map(sectionIcon);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('falls back to a generic icon for unknown sections', () => {
    expect(sectionIcon('unknown')).toBe('@tui.layout-grid');
  });
});
