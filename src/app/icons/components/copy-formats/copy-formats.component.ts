import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, OnDestroy, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiIcon, TuiTitle } from '@taiga-ui/core';
import { TuiSegmented } from '@taiga-ui/kit';
import { ProjectService } from '../../../shared/services/project.service';
import { downloadBlob } from '../../../shared/utils/download';
import { CatalogEntry, CopyFormat } from '../../models/catalog';
import { buildExportFormats } from '../../utils/icon-export';

type CopyOutcome = 'copied' | 'failed';

const OUTCOME_RESET_MS = 2500;
const EXPORT_SIZES = [16, 24, 32, 48] as const;
const DEFAULT_SIZE_INDEX = 1;

/**
 * Lists the Copy Formats of one selected entry. Clipboard formats get a copy control; download formats
 * (only present when the adapter allowed them) save their own value using the format's MIME type and file name.
 * Inline-SVG entries also get generated code snippets (React, Android, Flutter) with a size and color option.
 * A copy result is shown inline and announced through a polite live region. When the clipboard write fails,
 * the text appears in a read-only field so the user can copy it by hand.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-copy-formats',
  templateUrl: './copy-formats.component.html',
  styleUrl: './copy-formats.component.scss',
  imports: [TuiButton, TuiIcon, TuiSegmented, TuiTitle, TranslatePipe]
})
export class CopyFormatsComponent implements OnDestroy {
  private readonly translate = inject(TranslateService);
  private readonly project = inject(ProjectService);
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  readonly entry = input.required<CatalogEntry>();

  /** Copy-format outcome by format ID. Cleared when another entry is selected. */
  protected readonly outcomes = linkedSignal<CatalogEntry, Partial<Record<CopyFormat['id'], CopyOutcome>>>({
    source: this.entry,
    computation: () => ({})
  });

  protected readonly sizes = EXPORT_SIZES;
  protected readonly sizeIndex = signal(DEFAULT_SIZE_INDEX);
  /** `#rrggbb` chosen for the snippets, or null to keep the icon's own color handling. */
  protected readonly color = signal<string | null>(null);
  private readonly generated = computed(() => {
    const { sourceSvg, ligature } = this.entry();
    return sourceSvg
      ? buildExportFormats(sourceSvg, ligature, { size: EXPORT_SIZES[this.sizeIndex()], color: this.color() })
      : [];
  });
  /** Whether this entry can be kept in the project. It needs SVG source to show and export later. */
  protected readonly canAddToProject = computed(() => !!this.entry().sourceSvg);
  protected readonly inProject = computed(() => this.project.project().icons.some(icon => icon.id === this.entry().id));
  protected readonly projectFull = signal(false);
  protected readonly hasSnippets = computed(() => this.generated().length > 0);
  protected readonly formats = computed(() => [...this.entry().copyFormats, ...this.generated()]);

  /** Text for the live region. Updated only after a copy attempt, so screen readers announce results, not renders. */
  protected readonly announcement = computed(() => {
    const outcomes = this.outcomes();
    for (const format of this.formats()) {
      const outcome = outcomes[format.id];
      if (outcome) return this.message(outcome, format);
    }
    return '';
  });

  ngOnDestroy(): void {
    this.timers.forEach(timer => clearTimeout(timer));
  }

  protected toggleProject(): void {
    const { id, ligature, libraryName, sourceSvg, copyFormats } = this.entry();
    if (!sourceSvg) return;
    const done = this.project.toggleIcon({
      id, name: ligature, libraryName, svg: sourceSvg, exportable: copyFormats.some(format => format.id === 'svg')
    });
    this.projectFull.set(!done);
  }

  protected setColor(event: Event): void {
    this.color.set((event.target as HTMLInputElement).value);
  }
  protected canDownload(format: CopyFormat): boolean {
    return format.action === 'download' && !!format.mimeType && !!format.fileName && !!format.value;
  }

  protected message(outcome: CopyOutcome, format: CopyFormat): string {
    const key = outcome === 'copied' ? 'ICONS.COPY.COPIED' : 'ICONS.COPY.FAILED';
    return this.translate.instant(key, { label: this.translate.instant(format.label) });
  }

  protected async copy(format: CopyFormat): Promise<void> {
    let outcome: CopyOutcome = 'failed';
    try {
      await navigator.clipboard.writeText(format.value);
      outcome = 'copied';
    } catch {
      // Missing API, insecure context or denied permission all end in the manual-copy fallback.
    }
    this.setOutcome(format.id, outcome);
  }

  protected download(format: CopyFormat): void {
    if (!this.canDownload(format)) return;
    downloadBlob(new Blob([format.value], { type: format.mimeType }), format.fileName!);
  }

  private setOutcome(id: CopyFormat['id'], outcome: CopyOutcome): void {
    this.outcomes.update(current => ({ ...current, [id]: outcome }));
    clearTimeout(this.timers.get(id));
    // A failure keeps its fallback field until the next attempt; only the success confirmation expires.
    if (outcome === 'copied') {
      this.timers.set(id, setTimeout(() => this.outcomes.update(current => {
        const rest = { ...current };
        delete rest[id];
        return rest;
      }), OUTCOME_RESET_MS));
    }
  }
}
