import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, linkedSignal, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiIcon } from '@taiga-ui/core';
import { SearchGroup, SearchResult } from './search.model';

interface Row {
  readonly result: SearchResult;
  readonly index: number;
}

interface RowGroup {
  readonly id: string;
  readonly label: string;
  readonly rows: Row[];
}

/**
 * Grouped result list for the search overlay and the Dashboard box. Focus stays in the search input:
 * the input forwards its key presses to `handleKey` and points `aria-activedescendant` at `activeId`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-search-results',
  templateUrl: './search-results.component.html',
  styleUrls: ['./search-results.component.scss'],
  imports: [TranslatePipe, TuiIcon]
})
export class SearchResultsComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly groups = input.required<SearchGroup[]>();
  /** Element id of the list, and the prefix of every option id. */
  readonly listId = input('search-results');
  readonly label = input('');
  /** Highlight the first result as soon as there is one, so Enter opens it. */
  readonly autoActivate = input(false);
  readonly picked = output<SearchResult>();

  protected readonly view = computed<RowGroup[]>(() => {
    let index = 0;
    return this.groups().map(group => ({
      id: group.id,
      label: group.label,
      rows: group.results.map(result => ({ result, index: index++ }))
    }));
  });
  private readonly count = computed(() => this.view().reduce((sum, group) => sum + group.rows.length, 0));
  protected readonly active = linkedSignal<number>(() => (this.autoActivate() && this.count() > 0 ? 0 : -1));

  /** Id of the highlighted option, for `aria-activedescendant` on the input. Null when nothing is highlighted. */
  readonly activeId = computed(() => (this.active() >= 0 ? this.optionId(this.active()) : null));

  /** True when there is anything to show. */
  readonly hasResults = computed(() => this.count() > 0);

  /**
   * Arrow keys move the highlight, Enter opens it. Returns true when the key was used, so the caller
   * can skip its own handling. Enter with nothing highlighted is not used.
   */
  handleKey(event: KeyboardEvent): boolean {
    const total = this.count();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (total === 0) {
        return false;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const start = this.active();
      const next = start < 0 ? (step === 1 ? 0 : total - 1) : (start + step + total) % total;
      this.active.set(next);
      this.scrollTo(next);
      event.preventDefault();
      return true;
    }
    if (event.key === 'Enter' && this.active() >= 0) {
      const row = this.view().flatMap(group => group.rows).find(item => item.index === this.active());
      if (row) {
        this.picked.emit(row.result);
        event.preventDefault();
        return true;
      }
    }
    return false;
  }

  protected optionId(index: number): string {
    return `${this.listId()}-${index}`;
  }

  protected pick(result: SearchResult): void {
    this.picked.emit(result);
  }

  private scrollTo(index: number): void {
    this.host.nativeElement.querySelector(`[id="${this.optionId(index)}"]`)?.scrollIntoView({ block: 'nearest' });
  }
}
