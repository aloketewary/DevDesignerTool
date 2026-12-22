import { MainTabs } from '../model/main-tabs';

export interface NavGroup {
  readonly id: string;
  /** Translation key of the group label. */
  readonly label: string;
  readonly tabs: MainTabs[];
}

/** Which navigation group each main section belongs to. A section not listed lands in "More". */
const GROUP_OF_SECTION: Readonly<Record<string, string>> = {
  icons: 'assets',
  fonts: 'assets',
  colors: 'assets',
  palette: 'build',
  kit: 'build',
  ai: 'ai',
  frontend: 'tools',
  devops: 'tools',
  json: 'tools',
  text: 'tools'
};

const GROUPS: readonly { id: string; label: string }[] = [
  { id: 'assets', label: 'NAV.GROUP.ASSETS' },
  { id: 'build', label: 'NAV.GROUP.BUILD' },
  { id: 'ai', label: 'NAV.GROUP.AI' },
  { id: 'tools', label: 'NAV.GROUP.TOOLS' },
  { id: 'more', label: 'NAV.GROUP.MORE' }
];

/** Splits the main sections into the labelled navigation groups, in a fixed order. Empty groups are dropped. */
export function groupTabs(tabs: readonly MainTabs[]): NavGroup[] {
  return GROUPS
    .map(group => ({ ...group, tabs: tabs.filter(tab => (GROUP_OF_SECTION[tab.href] ?? 'more') === group.id) }))
    .filter(group => group.tabs.length > 0);
}
