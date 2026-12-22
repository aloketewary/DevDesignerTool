import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { CountTokens, loadCounter, PRICE_LIST, PROVIDERS, Provider } from '../../../text-tools/utils/token-cost';
import { FitGroup, fitGroups, FitRow, formatShare, formatWindow } from '../../utils/context-fit';

const COUNT_DELAY_MS = 150;
const DEFAULT_RESERVE = 4000;

const PROVIDER_NAMES: Readonly<Record<Provider, string>> = { openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google' };

const STATUS_TEXT = { fits: 'Fits', tight: 'Tight', over: 'Too long' } as const;

/** Shows how much of each model's context window a prompt takes. The count runs in the browser. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-context-fit',
  host: { class: 'page' },
  templateUrl: './context-fit.component.html',
  styleUrls: ['./context-fit.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiTextfield],
})
export class ContextFitComponent {
  protected readonly prompt = signal('');
  protected readonly reserve = signal(DEFAULT_RESERVE);
  protected readonly onlyFits = signal(false);
  protected readonly failed = signal(false);
  /** Tokens o200k_base counts in the prompt. The other models scale from it. */
  private readonly o200k = signal(0);
  private run = 0;
  private counter: Promise<CountTokens> | null = null;

  protected readonly tokens = this.o200k.asReadonly();
  private readonly all = computed<readonly FitGroup[]>(() =>
    fitGroups(PRICE_LIST.models, this.o200k(), this.reserve()).sort((a, b) => PROVIDERS.indexOf(a.provider) - PROVIDERS.indexOf(b.provider))
  );
  protected readonly groups = computed<readonly FitGroup[]>(() =>
    this.onlyFits()
      ? this.all().map(group => ({ ...group, rows: group.rows.filter(row => row.status !== 'over') })).filter(group => group.rows.length > 0)
      : this.all()
  );
  protected readonly tally = computed(() => {
    const rows = this.all().flatMap(group => group.rows);
    return {
      total: rows.length,
      fits: rows.filter(row => row.status === 'fits').length,
      tight: rows.filter(row => row.status === 'tight').length,
      over: rows.filter(row => row.status === 'over').length,
    };
  });
  protected readonly priceDate = PRICE_LIST.updated;

  constructor() {
    // The first count downloads the tokenizer vocabulary, so it waits for typing to pause.
    effect(onCleanup => {
      const text = this.prompt();
      if (!text) {
        this.run++;
        this.o200k.set(0);
        this.failed.set(false);
        return;
      }
      const timer = setTimeout(() => void this.count(text), COUNT_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected setReserve(value: unknown): void {
    this.reserve.set(Math.max(0, Math.floor(Number(value) || 0)));
  }

  protected providerName(provider: Provider): string {
    return PROVIDER_NAMES[provider];
  }

  protected statusText(row: FitRow): string {
    return STATUS_TEXT[row.status];
  }

  protected windowLabel(tokens: number): string {
    return formatWindow(tokens);
  }

  protected share(row: FitRow): string {
    return formatShare(row.used);
  }

  protected number(value: number): string {
    return value.toLocaleString('en-US');
  }

  protected roomText(row: FitRow): string {
    return row.room < 0 ? `${this.number(-row.room)} over` : this.number(row.room);
  }

  protected clear(): void {
    this.prompt.set('');
  }

  private async count(text: string): Promise<void> {
    const run = ++this.run;
    try {
      this.counter ??= loadCounter();
      const countTokens = await this.counter;
      const tokens = countTokens(text);
      if (run === this.run) {
        this.o200k.set(tokens);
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
