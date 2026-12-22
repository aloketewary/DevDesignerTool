import { groupTabs } from './section-groups';

const tab = (href: string) => ({ href, label: `MAIN.TABS.${href}`, content: href.toUpperCase() });

describe('groupTabs', () => {
  it('orders sections into Assets, Build, AI, Tools and More, keeping the order inside a group', () => {
    const groups = groupTabs(['about', 'text', 'kit', 'colors', 'icons', 'json', 'ai', 'fonts', 'palette'].map(tab));
    expect(groups.map(group => group.id)).toEqual(['assets', 'build', 'ai', 'tools', 'more']);
    expect(groups[0].tabs.map(item => item.href)).toEqual(['colors', 'icons', 'fonts']);
    expect(groups[1].tabs.map(item => item.href)).toEqual(['kit', 'palette']);
    expect(groups[2].tabs.map(item => item.href)).toEqual(['ai']);
    expect(groups[3].tabs.map(item => item.href)).toEqual(['text', 'json']);
    expect(groups[4].tabs.map(item => item.href)).toEqual(['about']);
  });

  it('drops groups with no sections and puts unknown sections under More', () => {
    const groups = groupTabs(['icons', 'surprise'].map(tab));
    expect(groups.map(group => group.id)).toEqual(['assets', 'more']);
    expect(groups[1].tabs[0].href).toBe('surprise');
  });

  it('returns nothing for no sections', () => {
    expect(groupTabs([])).toEqual([]);
  });
});
