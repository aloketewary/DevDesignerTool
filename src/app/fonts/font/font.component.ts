import { SpotlightDirective } from '../../shared/directives/spotlight.directive';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { TuiSelect } from '@taiga-ui/kit';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../shared/components/state-message/state-message.component';
import { UiService } from '../../shared/services/ui.service';
import { fontId } from '../font-id';
import { FONT_LANGUAGES, FontLanguage, languageById, subsetFor, supportsLanguage } from '../font-language';
import { FontSourceInfo, FONT_SOURCES, sourceLabel, sourceOf } from '../font-source';
import { FontsData, FontSource } from '../models/fonts-data';
import { LazyFontDirective } from './lazy-font.directive';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ToolTabGroup, ToolTabsComponent } from '../../shared/components/tool-tabs/tool-tabs.component';

const ALL_SOURCES = 'all';
const SOURCE_ICONS: Readonly<Record<FontSource, string>> = {
  google: '@tui.type',
  fontsource: '@tui.package',
  fontshare: '@tui.library',
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-font',
  host: { class: 'page' },
  templateUrl: './font.component.html',
  styleUrls: ['./font.component.scss'],
  imports: [SpotlightDirective, PageHeaderComponent, ToolTabsComponent,
    TuiButton, TuiInput, TuiSelect, TuiTextfield, FormsModule, RouterLink, SkeletonComponent, StateMessageComponent, LazyFontDirective
  ]
})
export class FontComponent {
  private uiService = inject(UiService);

  readonly categories = ['sans-serif', 'serif', 'display', 'handwriting', 'monospace'];

  fonts = rxResource({ stream: () => this.uiService.getFontsData(), defaultValue: [] as FontsData[] });
  /** `?q=` pre-fills the search, so global search can link to the matching fonts. */
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly queryParams = toSignal(this.route.queryParamMap);
  search = linkedSignal(() => this.queryParams()?.get('q') ?? '');
  category = signal<string | null>(null);
  source = signal<FontSource | null>(null);
  languageId = signal<string | null>(null);
  readonly language = computed(() => languageById(this.languageId()));
  /** Languages with at least one family, each with how many families cover it, in picker order. */
  readonly languages = computed<readonly { language: FontLanguage; count: number }[]>(() => {
    const all = this.fonts.hasValue() ? this.fonts.value() : [];
    return FONT_LANGUAGES
      .map(language => ({ language, count: all.filter(font => supportsLanguage(font, language)).length }))
      .filter(entry => entry.count > 0);
  });
  /** Picker items are the labels, because the select shows the item text. Each label carries its family count. */
  readonly languageOptions = computed(() => this.languages().map(entry => ({ id: entry.language.id, label: `${entry.language.label} (${entry.count})` })));
  readonly languageItems = computed(() => this.languageOptions().map(option => option.label));
  readonly languageLabel = computed(() => this.languageOptions().find(option => option.id === this.languageId())?.label ?? null);
  /** Text shown in each row: what the reader typed, else the language's sample, else the family name. */
  readonly sampleText = computed(() => this.previewText() || this.language()?.sample || '');
  /** Sources that have at least one family in the catalog, in filter order. */
  readonly sources = computed<readonly FontSourceInfo[]>(() => {
    const present = new Set((this.fonts.hasValue() ? this.fonts.value() : []).map(sourceOf));
    return FONT_SOURCES.filter(info => present.has(info.id));
  });
  /** The source filter as one group of tabs, like the Colors tools. */
  readonly sourceGroups = computed<readonly ToolTabGroup[]>(() => [{
    label: 'Source',
    tabs: [
      { id: ALL_SOURCES, label: 'All sources', icon: '@tui.layers' },
      ...this.sources().map(info => ({ id: info.id, label: info.label, icon: SOURCE_ICONS[info.id] })),
    ],
  }]);
  protected readonly ALL_SOURCES = ALL_SOURCES;
  previewText = signal('');

  filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const category = this.category();
    const source = this.source();
    const language = this.language();
    return (this.fonts.hasValue() ? this.fonts.value() : []).filter(font =>
      (!category || font.category === category) && (!source || sourceOf(font) === source) && (!language || supportsLanguage(font, language))
      && (!term || font.family.toLowerCase().includes(term)));
  });

  setSource(id: string) {
    this.source.set(this.sources().find(info => info.id === id)?.id ?? null);
  }
  sourceName(fontData: FontsData): string {
    return sourceLabel(sourceOf(fontData));
  }

  /** Subset a row loads for the chosen language, or null to use the family's default file. */
  rowSubset(font: FontsData): string | null {
    const language = this.language();
    return language ? subsetFor(font, language) : null;
  }

  /** Sample the row can load as a tiny file: only when the reader has not typed their own text. */
  rowSampleText(): string | null {
    return this.previewText() ? null : (this.language()?.sample ?? null);
  }

  /** Picks a language by the label the select shows. A cleared select (null) means any language. */
  setLanguage(label: string | null) {
    this.languageId.set(this.languageOptions().find(option => option.label === label)?.id ?? null);
  }

  getFontName(fontData: FontsData) {
    return `"${fontData.family}", ${fontData.category}`;
  }

  previewPath(fontData: FontsData) {
    return `/fonts/${fontId(fontData.family)}`;
  }


  trackByFamily(_index: number, font: FontsData) {
    return font.family;
  }

  clearFilters() {
    this.clearSearch();
    this.category.set(null);
    this.source.set(null);
    this.languageId.set(null);
  }

  /** Drops the `?q=` filter that global search applied. */
  clearSearch() {
    this.search.set('');
    void this.router.navigate([], { relativeTo: this.route, queryParams: { q: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
