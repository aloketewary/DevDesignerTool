import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TuiButton, TuiInput } from '@taiga-ui/core';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../shared/components/state-message/state-message.component';
import { UiService } from '../../shared/services/ui.service';
import { fontId } from '../font-id';
import { FontsData } from '../models/fonts-data';
import { LazyFontDirective } from './lazy-font.directive';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-font',
  host: { class: 'page' },
  templateUrl: './font.component.html',
  styleUrls: ['./font.component.scss'],
  imports: [PageHeaderComponent, 
    TuiButton, TuiInput, FormsModule, RouterLink, SkeletonComponent, StateMessageComponent, LazyFontDirective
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
  previewText = signal('');

  filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const category = this.category();
    return (this.fonts.hasValue() ? this.fonts.value() : []).filter(font =>
      (!category || font.category === category) && (!term || font.family.toLowerCase().includes(term)));
  });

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
  }

  /** Drops the `?q=` filter that global search applied. */
  clearSearch() {
    this.search.set('');
    void this.router.navigate([], { relativeTo: this.route, queryParams: { q: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
