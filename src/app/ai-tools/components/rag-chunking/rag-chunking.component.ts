import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { ChoiceGroupComponent, ChoiceOption } from '../../../frontend-tools/components/choice-group/choice-group.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { Encoder, loadEncoder } from '../../../text-tools/utils/token-cost';
import {
  charStarts, Chunk, chunkCount, ChunkUnit, chunkText, MAX_CHUNK_TEXT, normalizeSettings, segmentsOf, summarize, tokenStarts, wordStarts,
} from '../../utils/rag-chunker';

const TYPING_DELAY_MS = 150;
const PAGE_SIZE = 50;
/** More chunks than this and the highlight view would be thousands of elements, so the page asks for a bigger chunk size. */
const MAX_CHUNKS = 3000;
const TONES = 6;

const UNITS: readonly (ChoiceOption & { readonly id: ChunkUnit; readonly noun: string; readonly size: number; readonly overlap: number })[] = [
  { id: 'chars', label: 'Characters', noun: 'characters', size: 500, overlap: 50 },
  { id: 'words', label: 'Words', noun: 'words', size: 50, overlap: 10 },
  { id: 'tokens', label: 'Tokens (o200k)', noun: 'tokens', size: 64, overlap: 8 },
];

const SAMPLE = `Retrieval-augmented generation looks up passages that match a question and puts them in the prompt. The model can then answer from your documents instead of from memory.

Each document is split into chunks first. A chunk that is too small loses the sentences around it. A chunk that is too large mixes several topics, and its embedding matches none of them well.

Overlap repeats the end of one chunk at the start of the next. It helps when an answer sits across a boundary, but it also stores the same text twice and can return near-duplicate results.

Check where the splits fall. A chunk that starts in the middle of a word or a sentence is a common cause of poor retrieval.`;

/** Splits a pasted document the way a fixed-size chunker would, and shows where each chunk starts, ends and overlaps. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-rag-chunking',
  host: { class: 'page' },
  templateUrl: './rag-chunking.component.html',
  styleUrls: ['./rag-chunking.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiTextfield, ChoiceGroupComponent],
})
export class RagChunkingComponent {
  protected readonly units = UNITS;
  protected readonly maxText = MAX_CHUNK_TEXT;
  protected readonly maxChunks = MAX_CHUNKS;
  protected readonly input = signal('');
  protected readonly unit = signal<ChunkUnit>('chars');
  protected readonly sizeField = signal<number>(UNITS[0].size);
  protected readonly overlapField = signal<number>(UNITS[0].overlap);
  protected readonly visible = signal(PAGE_SIZE);
  protected readonly failed = signal(false);

  /** The pasted text once typing has paused, cut to the length the page handles. */
  protected readonly doc = signal('');
  private readonly encoder = signal<Encoder | null>(null);
  private loading: Promise<Encoder> | null = null;

  protected readonly truncated = computed(() => this.input().length > MAX_CHUNK_TEXT);
  protected readonly settings = computed(() => normalizeSettings(this.sizeField(), this.overlapField()));
  protected readonly overlapCapped = computed(() => Math.max(0, Math.floor(Number(this.overlapField()) || 0)) > this.settings().overlap);
  protected readonly noun = computed(() => UNITS.find(entry => entry.id === this.unit())?.noun ?? '');
  protected readonly waitingForTokenizer = computed(() => this.unit() === 'tokens' && this.doc() !== '' && !this.encoder() && !this.failed());

  private readonly starts = computed<readonly number[] | null>(() => {
    const text = this.doc();
    switch (this.unit()) {
      case 'chars':
        return charStarts(text);
      case 'words':
        return wordStarts(text);
      case 'tokens': {
        const encoder = this.encoder();
        return encoder ? tokenStarts(text, encoder) : null;
      }
    }
  });
  protected readonly unitCount = computed(() => this.starts()?.length ?? 0);
  protected readonly tooMany = computed(() => {
    const count = chunkCount(this.unitCount(), this.settings());
    return count > MAX_CHUNKS ? count : 0;
  });
  protected readonly chunks = computed<readonly Chunk[]>(() => {
    const starts = this.starts();
    return starts && this.tooMany() === 0 ? chunkText(this.doc(), starts, this.settings()) : [];
  });
  protected readonly summary = computed(() => summarize(this.chunks()));
  protected readonly segments = computed(() => {
    const chunkStarts = new Map(this.chunks().map(chunk => [chunk.start, chunk.index]));
    return segmentsOf(this.doc(), this.chunks()).map(segment => ({
      ...segment,
      overlaps: segment.count > 1,
      toneA: segment.first % TONES,
      toneB: (segment.first + segment.count - 1) % TONES,
      startsChunk: chunkStarts.get(segment.start) ?? null,
    }));
  });
  protected readonly shownChunks = computed(() => this.chunks().slice(0, this.visible()));
  protected readonly remaining = computed(() => this.chunks().length - this.shownChunks().length);
  protected readonly nextPage = computed(() => Math.min(this.remaining(), PAGE_SIZE));

  constructor() {
    // Counting tokens can take a while on a long document, so every view waits for typing to pause.
    effect(onCleanup => {
      const text = this.input();
      const timer = setTimeout(() => {
        this.doc.set(text.slice(0, MAX_CHUNK_TEXT));
        this.visible.set(PAGE_SIZE);
      }, TYPING_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
    // The vocabulary is a large file, so it downloads the first time the token unit is chosen.
    effect(() => {
      if (this.unit() === 'tokens' && !this.encoder() && !this.failed()) {
        void this.loadVocabulary();
      }
    });
  }

  protected setUnit(id: string): void {
    const unit = UNITS.find(entry => entry.id === id);
    if (unit && unit.id !== this.unit()) {
      this.unit.set(unit.id);
      // A good size in characters is far too large in words, so each unit starts from its own usual values.
      this.sizeField.set(unit.size);
      this.overlapField.set(unit.overlap);
      this.visible.set(PAGE_SIZE);
    }
  }

  protected setNumber(target: 'size' | 'overlap', value: unknown): void {
    (target === 'size' ? this.sizeField : this.overlapField).set(Number(value) || 0);
    this.visible.set(PAGE_SIZE);
  }

  protected useSample(): void {
    this.input.set(SAMPLE);
  }

  protected clear(): void {
    this.input.set('');
  }

  protected showMore(): void {
    this.visible.update(count => count + PAGE_SIZE);
  }

  protected retry(): void {
    this.failed.set(false);
  }

  protected number(value: number): string {
    return value.toLocaleString('en-US');
  }

  private async loadVocabulary(): Promise<void> {
    try {
      this.loading ??= loadEncoder();
      this.encoder.set(await this.loading);
    } catch {
      // A failed download is not kept, so Try again starts a new one.
      this.loading = null;
      this.failed.set(true);
    }
  }
}
