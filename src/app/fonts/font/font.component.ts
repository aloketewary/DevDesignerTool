import { ChangeDetectionStrategy, Component, computed, OnInit, signal } from '@angular/core';
import { UiService } from './../../shared/services/ui.service';
import { FontsData } from './../models/fonts-data';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
  selector: 'app-font',
  templateUrl: './font.component.html',
  styleUrls: ['./font.component.scss']
})
export class FontComponent implements OnInit {
  readonly categories = ['sans-serif', 'serif', 'display', 'handwriting', 'monospace'];
  fontsDatas = signal<Array<FontsData>>([]);
  isLoading = signal(true);
  search = signal('');
  category = signal<string | null>(null);
  previewText = signal('');

  filtered = computed(() => {
    const term = this.search().trim().toLowerCase();
    const category = this.category();
    return this.fontsDatas().filter(font =>
      (!category || font.category === category) && (!term || font.family.toLowerCase().includes(term)));
  });

  constructor(private uiService: UiService) { }

  ngOnInit() {
    this.uiService.getFontsData().subscribe((_fontsData) => {
      this.fontsDatas.set(_fontsData);
      this.isLoading.set(false);
    });
  }

  getFontName(fontData: FontsData) {
    return `"${fontData.family}", ${fontData.category}`;
  }

  trackByFamily(_index: number, font: FontsData) {
    return font.family;
  }
}
