import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogEntry, ConceptMatch } from '../../models/catalog';
import { IconGlyphComponent } from '../icon-glyph/icon-glyph.component';

/** Short, distinct labels for every configured collection ID. Style and version are part of the label. */
export const COLLECTION_ABBREVIATIONS: Readonly<Record<string, string>> = {
  'material-filled': 'MF',
  'material-outlined': 'MO',
  'material-round': 'MR',
  'material-sharp': 'MS',
  mdi: 'MDI',
  fa: 'FA4',
  'fa6-solid': 'FA6S',
  'fa6-regular': 'FA6R',
  'fa6-brands': 'FA6B',
  lucide: 'LU',
  tabler: 'TB',
  heroicons: 'HI',
  phosphor: 'PH',
  bootstrap: 'BI'
};

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-concept-results',
  imports: [IconGlyphComponent, TranslatePipe],
  templateUrl: './concept-results.component.html',
  styleUrl: './concept-results.component.scss'
})
export class ConceptResultsComponent {
  readonly matches = input.required<readonly ConceptMatch[]>();
  readonly selectedKey = input<string | null>(null);
  readonly comparedKeys = input<readonly string[]>([]);

  readonly selection = output<ConceptMatch>();
  readonly compareToggle = output<ConceptMatch>();

  private readonly resultsGrid = viewChild<ElementRef<HTMLElement>>('resultsGrid');
  private readonly focusedKey = signal<string | null>(null);

  readonly focusedIndex = computed(() => {
    const matches = this.matches();
    if (!matches.length) return -1;

    const index = matches.findIndex(match => match.key === this.focusedKey());
    return index < 0 ? 0 : index;
  });

  isFocused(index: number): boolean {
    return this.focusedIndex() === index;
  }

  isCompared(key: string): boolean {
    return this.comparedKeys().includes(key);
  }

  cardLibraries(match: ConceptMatch): string {
    return match.entries.map(entry => entry.collectionName).join(', ');
  }

  /** Known IDs use the fixed table. Unknown IDs fall back to their ID segments, so they stay distinct from known ones. */
  libraryAbbreviation(entry: CatalogEntry): string {
    const known = COLLECTION_ABBREVIATIONS[entry.collectionId];
    if (known) return known;
    const segments = entry.collectionId.split(/[^a-z0-9]+/i).filter(Boolean);
    const fallback = segments.length > 1
      ? segments.map(segment => segment[0]).join('')
      : (segments[0] ?? entry.collectionId).slice(0, 3);
    return fallback.toUpperCase();
  }

  onCardFocus(match: ConceptMatch): void {
    this.focusedKey.set(match.key);
  }

  onCardKeydown(event: KeyboardEvent, match: ConceptMatch): void {
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
        event.preventDefault();
        this.moveFocus(event.key, match.key);
        break;
      case 'Enter':
        event.preventDefault();
        this.selection.emit(match);
        break;
      case ' ':
        event.preventDefault();
        this.compareToggle.emit(match);
        break;
    }
  }

  /** Stops the native Space click, which some browsers fire on keyup, from also selecting the card. */
  onCardKeyup(event: KeyboardEvent): void {
    if (event.key === ' ') event.preventDefault();
  }

  private moveFocus(direction: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown', key: string): void {
    const buttons = Array.from(this.resultsGrid()?.nativeElement.querySelectorAll<HTMLButtonElement>('.concept-card') ?? []);
    if (buttons.length < 2) return;

    const currentIndex = buttons.findIndex(button => button.dataset['key'] === key);
    if (currentIndex < 0) return;

    const current = this.center(buttons[currentIndex].getBoundingClientRect());
    const horizontal = direction === 'ArrowLeft' || direction === 'ArrowRight';
    const sign = direction === 'ArrowLeft' || direction === 'ArrowUp' ? -1 : 1;
    const candidates = buttons.flatMap((button, index) => {
      if (index === currentIndex) return [];

      const center = this.center(button.getBoundingClientRect());
      const primaryDelta = horizontal ? center.x - current.x : center.y - current.y;
      if (primaryDelta * sign <= 0) return [];

      const secondaryDelta = horizontal ? center.y - current.y : center.x - current.x;
      return [{ index, score: Math.abs(primaryDelta) + Math.abs(secondaryDelta) * 2 }];
    });

    if (candidates.length) {
      candidates.sort((a, b) => a.score - b.score);
      buttons[candidates[0].index].focus();
      return;
    }

    const wrapIndex = buttons.flatMap((button, index) => {
      if (index === currentIndex) return [];
      const center = this.center(button.getBoundingClientRect());
      const primary = horizontal ? center.x : center.y;
      const secondary = horizontal ? center.y : center.x;
      return [{ index, primary, secondary }];
    }).sort((a, b) => {
      const primaryOrder = sign > 0 ? a.primary - b.primary : b.primary - a.primary;
      return primaryOrder || Math.abs(a.secondary - (horizontal ? current.y : current.x))
        - Math.abs(b.secondary - (horizontal ? current.y : current.x));
    })[0]?.index;

    if (wrapIndex !== undefined) buttons[wrapIndex].focus();
  }

  private center(rect: DOMRect): { x: number; y: number } {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
}
