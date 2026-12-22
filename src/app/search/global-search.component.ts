import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { GlobalSearchService } from './global-search.service';
import { SearchResultsComponent } from './search-results.component';
import { SearchResult, SearchScope } from './search.model';

const SCOPE_KEYS: Readonly<Record<SearchScope, string>> = {
  all: 'SEARCH.SCOPE.ALL',
  icons: 'SEARCH.SCOPE.ICONS',
  fonts: 'SEARCH.SCOPE.FONTS',
  colors: 'SEARCH.SCOPE.COLORS'
};

/** The Cmd/Ctrl+K search overlay. It starts scoped to the current screen; Backspace on an empty field widens it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-global-search',
  templateUrl: './global-search.component.html',
  styleUrls: ['./global-search.component.scss'],
  imports: [SearchResultsComponent, TranslatePipe, TuiButton, TuiIcon]
})
export class GlobalSearchComponent {
  private readonly document = inject(DOCUMENT);
  protected readonly search = inject(GlobalSearchService);

  private readonly input = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly resultList = viewChild(SearchResultsComponent);

  protected readonly groups = computed(() => this.search.search(this.search.scope(), this.search.query()));
  protected readonly hasQuery = computed(() => this.search.query().trim().length > 0);
  protected readonly scopeKey = computed(() => SCOPE_KEYS[this.search.scope()]);
  protected readonly placeholderKey = computed(() => `SEARCH.PLACEHOLDER.${this.search.scope().toUpperCase()}`);
  protected readonly hintKey = computed(() => `SEARCH.HINT.${this.search.scope().toUpperCase()}`);
  protected readonly activeId = computed(() => this.resultList()?.activeId() ?? null);

  private returnFocusTo: HTMLElement | null = null;

  constructor() {
    // Focus the field when the overlay opens, and hand focus back to where the user was when it closes.
    effect(() => {
      const field = this.input();
      if (field) {
        untracked(() => {
          const active = this.document.activeElement;
          this.returnFocusTo = active instanceof HTMLElement && active !== this.document.body ? active : null;
        });
        field.nativeElement.focus();
      }
    });
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKey(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.search.toggle();
      if (!this.search.isOpen()) {
        this.restoreFocus();
      }
    }
  }

  /** Remembers what was pasted, with its line breaks, so the search can offer the tool that fits it. */
  protected onPaste(event: ClipboardEvent): void {
    void this.search.setPasted(event.clipboardData?.getData('text/plain') ?? '');
  }

  protected onInput(value: string): void {
    this.search.query.set(value);
  }

  protected onFieldKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'Backspace' && !this.search.query() && this.search.scope() !== 'all') {
      event.preventDefault();
      this.widen();
      return;
    }
    this.resultList()?.handleKey(event);
  }

  /** Keeps Tab inside the dialog: the field, the scope chip and the close button. */
  protected onDialogKey(event: KeyboardEvent): void {
    if (event.key !== 'Tab') {
      return;
    }
    const stops = Array.from(this.dialog()?.nativeElement.querySelectorAll<HTMLElement>('input, button') ?? []);
    if (stops.length === 0) {
      return;
    }
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = this.document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  protected widen(): void {
    this.search.scope.set('all');
    this.input()?.nativeElement.focus();
  }

  protected close(): void {
    this.search.close();
    this.restoreFocus();
  }

  protected pick(result: SearchResult): void {
    this.search.activate(result);
    this.returnFocusTo = null;
  }

  private restoreFocus(): void {
    this.returnFocusTo?.focus();
    this.returnFocusTo = null;
  }
}
