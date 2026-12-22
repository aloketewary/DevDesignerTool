import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { CountTokens, formatUsd, loadCounter, PRICE_LIST, PROVIDERS, Provider } from '../../../text-tools/utils/token-cost';
import { formatShare, formatWindow } from '../../utils/context-fit';
import {
  DEFAULT_WINDOW_MODELS, SectionId, SectionTokens, WarningKind, WINDOW_SECTIONS, windowRow, WindowRow, WindowStatus,
} from '../../utils/context-window';

const COUNT_DELAY_MS = 150;
const DEFAULT_RESERVE = 4000;
const EMPTY: SectionTokens = { system: 0, tools: 0, rag: 0, history: 0 };
const PROVIDER_NAMES: Readonly<Record<Provider, string>> = { openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google' };
const STATUS_TEXT: Readonly<Record<WindowStatus, string>> = { fits: 'Fits', near: 'Nearly full', tight: 'Tight', over: 'Too long' };
const WARNING_TEXT: Readonly<Record<WarningKind, string>> = {
  over: 'Over the window',
  tight: 'No room for the reply',
  near: 'Nearly full',
  tier: 'Higher rate',
  'near-tier': 'Higher rate close',
};

const TOOL_SAMPLE = JSON.stringify({
  type: 'function',
  function: {
    name: 'search_orders',
    description: 'Find a customer order by its number, the email on the order or a date range.',
    parameters: {
      type: 'object',
      properties: { order_id: { type: 'string' }, email: { type: 'string' }, from: { type: 'string', format: 'date' }, to: { type: 'string', format: 'date' } },
    },
  },
});
const CHUNK_SAMPLE = 'Refunds are issued to the original payment method within five business days. Orders that shipped can be returned for thirty days after delivery, and the customer pays for the return label unless the item arrived damaged.\n\n';
const TURN_SAMPLE = 'User: Where is my order?\nAssistant: I found it. It left the warehouse yesterday and should arrive on Thursday.\n';

const SAMPLE: Readonly<Record<SectionId, string>> = {
  system: 'You are a support assistant for Acme Cloud. Answer only from the context you are given. If the answer is not there, say so and offer to open a ticket. Keep replies under 150 words and name the document you used.',
  tools: Array.from({ length: 12 }, () => TOOL_SAMPLE).join('\n'),
  rag: CHUNK_SAMPLE.repeat(1400),
  history: TURN_SAMPLE.repeat(800),
};

/** Stacks the parts of a request (system prompt, tool definitions, RAG chunks, chat history) against the context window of each model. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-context-window',
  host: { class: 'page' },
  templateUrl: './context-window.component.html',
  styleUrls: ['./context-window.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiTextfield],
})
export class ContextWindowComponent {
  protected readonly sections = WINDOW_SECTIONS;
  protected readonly texts = signal<Readonly<Record<SectionId, string>>>({ system: '', tools: '', rag: '', history: '' });
  protected readonly reserve = signal(DEFAULT_RESERVE);
  protected readonly failed = signal(false);
  protected readonly priceDate = PRICE_LIST.updated;
  protected readonly modelGroups = PROVIDERS.map(provider => ({
    provider,
    name: PROVIDER_NAMES[provider],
    models: PRICE_LIST.models.filter(model => model.provider === provider),
  })).filter(group => group.models.length > 0);
  protected readonly selected = signal<readonly string[]>(DEFAULT_WINDOW_MODELS.filter(id => PRICE_LIST.models.some(model => model.id === id)));

  /** Tokens o200k_base counts in each part. The other models scale from them. */
  protected readonly counts = signal<SectionTokens>(EMPTY);
  protected readonly total = computed(() => this.counts().system + this.counts().tools + this.counts().rag + this.counts().history);
  protected readonly rows = computed<readonly WindowRow[]>(() =>
    PRICE_LIST.models.filter(model => this.selected().includes(model.id)).map(model => windowRow(model, this.counts(), this.reserve()))
  );
  protected readonly hasText = computed(() => Object.values(this.texts()).some(text => text !== ''));
  protected readonly warned = computed(() => this.rows().filter(row => row.warnings.length > 0).length);

  private run = 0;
  private counter: Promise<CountTokens> | null = null;

  constructor() {
    // The first count downloads the tokenizer vocabulary, so counting waits for typing to pause.
    effect(onCleanup => {
      const texts = this.texts();
      if (!this.hasText()) {
        this.run++;
        this.counts.set(EMPTY);
        this.failed.set(false);
        return;
      }
      const timer = setTimeout(() => void this.count(texts), COUNT_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected setText(id: SectionId, value: string): void {
    this.texts.update(texts => ({ ...texts, [id]: value }));
  }

  protected setReserve(value: unknown): void {
    this.reserve.set(Math.max(0, Math.floor(Number(value) || 0)));
  }

  protected toggle(id: string): void {
    this.selected.update(ids => (ids.includes(id) ? ids.filter(entry => entry !== id) : [...ids, id]));
  }

  protected useSample(): void {
    this.texts.set(SAMPLE);
  }

  protected clear(): void {
    this.texts.set({ system: '', tools: '', rag: '', history: '' });
  }

  protected tokensOf(id: SectionId): number {
    return this.counts()[id];
  }

  protected number(value: number): string {
    return value.toLocaleString('en-US');
  }

  protected windowLabel(tokens: number): string {
    return formatWindow(tokens);
  }

  protected share(row: WindowRow): string {
    return formatShare(row.used);
  }

  protected statusText(row: WindowRow): string {
    return STATUS_TEXT[row.status];
  }

  protected warningText(kind: WarningKind): string {
    return WARNING_TEXT[kind];
  }

  protected cost(row: WindowRow): string {
    return formatUsd(row.inputCost);
  }

  protected roomText(row: WindowRow): string {
    return row.room < 0 ? `${this.number(-row.room)} over` : this.number(row.room);
  }

  protected barLabel(row: WindowRow): string {
    const parts = row.segments.map(segment => `${this.sectionLabel(segment.id)} ${this.number(segment.tokens)}`).join(', ');
    return `${row.model.label}: ${parts}, reply reserve ${this.number(row.reserve)}, window ${this.windowLabel(row.model.context)}. ${this.statusText(row)}.`;
  }

  protected sectionLabel(id: SectionId): string {
    return this.sections.find(info => info.id === id)?.label ?? id;
  }

  private async count(texts: Readonly<Record<SectionId, string>>): Promise<void> {
    const run = ++this.run;
    try {
      this.counter ??= loadCounter();
      const countTokens = await this.counter;
      const next = Object.fromEntries(this.sections.map(info => [info.id, texts[info.id] ? countTokens(texts[info.id]) : 0])) as SectionTokens;
      if (run === this.run) {
        this.counts.set(next);
        this.failed.set(false);
      }
    } catch {
      // A failed download is not kept, so the next edit tries again.
      this.counter = null;
      if (run === this.run) {
        this.failed.set(true);
      }
    }
  }
}
