import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TuiButton, TuiInput } from '@taiga-ui/core';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../shared/components/state-message/state-message.component';
import { UiService } from '../../shared/services/ui.service';
import { fontId } from '../font-id';
import { FontsData } from '../models/fonts-data';
import { LazyFontDirective } from './lazy-font.directive';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-font',
  templateUrl: './font.component.html',
  styleUrls: ['./font.component.scss'],
  imports: [
    TuiButton, TuiInput, FormsModule, RouterLink, SkeletonComponent, StateMessageComponent, LazyFontDirective
  ]
})
export class FontComponent {
  private uiService = inject(UiService);

  readonly categories = ['sans-serif', 'serif', 'display', 'handwriting', 'monospace'];

  fonts = rxResource({ stream: () => this.uiService.getFontsData(), defaultValue: [] as FontsData[] });
  search = signal('');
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
    this.search.set('');
    this.category.set(null);
  }
}
