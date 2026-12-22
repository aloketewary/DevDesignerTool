import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiIcon, TuiLink } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { AppStats } from '../../../shared/model/app-stats';
import { UiService } from '../../../shared/services/ui.service';
import { sectionIcon } from '../../../shared/utils/section-icons';
import { AboutModel } from '../../model/about.model';
import { CHANGELOG_PAGE_SIZE, groupByMonth, toEntries, typeCounts } from '../../utils/changelog';

const REPO_URL = 'https://github.com/aloketewary/DevDesignerTool';

/** The tools the About page lists, with the keys of their names and one-line descriptions. */
const TOOLS = [
  { href: 'icons', name: 'MAIN.TABS.ICON', text: 'DASHBOARD.SCREENS.ICONS' },
  { href: 'fonts', name: 'MAIN.TABS.FONT', text: 'DASHBOARD.SCREENS.FONTS' },
  { href: 'colors', name: 'MAIN.TABS.COLOR', text: 'DASHBOARD.SCREENS.COLORS' },
  { href: 'palette', name: 'MAIN.TABS.PALETTE', text: 'DASHBOARD.SCREENS.PALETTE' },
  { href: 'kit', name: 'MAIN.TABS.KIT', text: 'DASHBOARD.SCREENS.KIT' },
  { href: 'prompt', name: 'MAIN.TABS.PROMPT', text: 'DASHBOARD.SCREENS.PROMPT' },
  { href: 'json', name: 'MAIN.TABS.JSON', text: 'DASHBOARD.SCREENS.JSON' },
  { href: 'text', name: 'MAIN.TABS.TEXT', text: 'DASHBOARD.SCREENS.TEXT' }
].map(tool => ({ ...tool, icon: sectionIcon(tool.href) }));

/** Things that do not work the way people may expect, as translation keys under ABOUT.LIMITS. */
const LIMITS = ['FONT_FILES', 'FONTSHARE', 'CJK_TYPING', 'SAMPLES', 'OFFLINE', 'EYEDROPPER', 'PROJECT', 'ENGLISH'] as const;

/** Ideas being considered, as translation keys under ABOUT.ROADMAP. They are not promises or dates. */
const ROADMAP = ['COMPARE', 'FAVORITES', 'LANGUAGES'] as const;

/** What the project is built with. Names only, so nothing here drifts out of date. */
const BUILT_WITH = ['Angular 22', 'Taiga UI 5', 'TypeScript', 'Signals and zoneless', 'culori', 'js-yaml', 'Ajv', 'gpt-tokenizer', 'Fontsource', 'Google Fonts', 'Fontshare'];

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-about',
  host: { class: 'page' },
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss'],
  imports: [
    DatePipe, DecimalPipe, RouterLink, TranslatePipe, TuiButton, TuiIcon, TuiLink,
    PageHeaderComponent, SkeletonComponent, StateMessageComponent
  ]
})
export class AboutComponent {
  private uiService = inject(UiService);

  protected readonly repoUrl = REPO_URL;
  protected readonly issuesUrl = `${REPO_URL}/issues`;
  protected readonly licenseUrl = `${REPO_URL}/blob/master/LICENSE`;
  protected readonly authorUrl = 'https://github.com/aloketewary';
  protected readonly tools = TOOLS;
  protected readonly builtWith = BUILT_WITH;
  protected readonly limits = LIMITS;
  protected readonly roadmap = ROADMAP;

  changelog = rxResource({ stream: () => this.uiService.getChangeLog(), defaultValue: [] as AboutModel[] });
  /** Counts and the version shown in the header. The page works without them. */
  protected readonly stats = rxResource<AppStats | null, void>({ stream: () => this.uiService.getAppStats(), defaultValue: null });

  protected readonly info = computed(() => (this.stats.hasValue() ? this.stats.value() : null));
  protected readonly entries = computed(() => toEntries(this.changelog.hasValue() ? this.changelog.value() : []));
  protected readonly latest = computed(() => this.entries()[0] ?? null);
  protected readonly types = computed(() => typeCounts(this.entries()));
  /** Selected type, or null for every type. */
  protected readonly typeFilter = signal<string | null>(null);
  protected readonly filtered = computed(() => {
    const type = this.typeFilter();
    return type ? this.entries().filter(entry => entry.type === type) : this.entries();
  });
  /** How many entries are shown. Starts over whenever the filter changes. */
  protected readonly limit = linkedSignal(() => {
    this.typeFilter();
    return CHANGELOG_PAGE_SIZE;
  });
  protected readonly visible = computed(() => this.filtered().slice(0, this.limit()));
  protected readonly months = computed(() => groupByMonth(this.visible()));
  protected readonly remaining = computed(() => this.filtered().length - this.visible().length);
  protected readonly nextCount = computed(() => Math.min(CHANGELOG_PAGE_SIZE, this.remaining()));

  protected showMore(): void {
    this.limit.update(current => current + CHANGELOG_PAGE_SIZE);
  }

  protected showAll(): void {
    this.limit.set(this.filtered().length);
  }
}
