import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton } from '@taiga-ui/core';
import { RegexAnalysis, analyzeRegex } from '../../utils/regex-analyze';
import { RedosFinding, attackInput } from '../../utils/regex-redos';
import { groupColorClass } from '../../utils/regex-run';
import { RegexRunner } from '../../utils/regex-runner';

interface StressRow {
  readonly length: number;
  /** Milliseconds the run took, or null when it was stopped for taking too long. */
  readonly ms: number | null;
}

type StressState =
  | { readonly status: 'idle' }
  | { readonly status: 'running'; readonly finding: number }
  | { readonly status: 'done'; readonly finding: number; readonly rows: readonly StressRow[]; readonly slow: boolean };

const IDLE: StressState = { status: 'idle' };
/** Input sizes for the stress test. Exponential patterns need few characters, polynomial ones need thousands. */
const EXPONENTIAL_LENGTHS = [16, 20, 24, 28];
const POLYNOMIAL_LENGTHS = [2000, 8000, 32000];
/** A run this slow, in milliseconds, counts as confirmed. */
const SLOW_MS = 250;

/**
 * Explains a regular expression: the pattern with its capture groups colored, a plain-English walk through its parts,
 * and a check for shapes that cause catastrophic backtracking. It has its own worker, so a stress test never
 * interrupts the tester's run.
 */
@Component({
  selector: 'app-regex-debugger',
  templateUrl: './regex-debugger.component.html',
  styleUrl: './regex-debugger.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [RegexRunner],
  imports: [TranslatePipe, TuiButton],
})
export class RegexDebuggerComponent {
  readonly pattern = input.required<string>();
  readonly flags = input.required<string>();
  private readonly runner = inject(RegexRunner);
  protected readonly groupClass = groupColorClass;
  protected readonly analysis = computed<RegexAnalysis | null>(() => analyzeRegex(this.pattern(), this.flags()));
  protected readonly hasHigh = computed(() => this.analysis()?.findings.some(finding => finding.severity === 'high') ?? false);
  /** A new pattern or flag clears the last stress test. */
  protected readonly stress = linkedSignal<{ pattern: string; flags: string }, StressState>({
    source: () => ({ pattern: this.pattern(), flags: this.flags() }),
    computation: () => IDLE,
  });

  protected async stressTest(finding: RedosFinding, index: number): Promise<void> {
    const key = `${this.flags()}/${this.pattern()}`;
    const pattern = this.pattern();
    const flags = this.flags().replace('g', '');
    this.stress.set({ status: 'running', finding: index });
    const rows: StressRow[] = [];
    // The first run pays for starting the worker, so it is not counted.
    await this.runner.run({ pattern: 'a', flags: '', text: 'a', replacement: null });
    for (const length of finding.kind === 'polynomial' ? POLYNOMIAL_LENGTHS : EXPONENTIAL_LENGTHS) {
      const text = attackInput(finding, length);
      if (text === null) {
        break;
      }
      const started = performance.now();
      const response = await this.runner.run({ pattern, flags, text, replacement: null });
      if (response === null || key !== `${this.flags()}/${this.pattern()}`) {
        return;
      }
      if (response.ok === false && response.kind === 'timeout') {
        rows.push({ length, ms: null });
        break;
      }
      rows.push({ length, ms: Math.round(performance.now() - started) });
    }
    const last = rows[rows.length - 1];
    this.stress.set({ status: 'done', finding: index, rows, slow: !!last && (last.ms === null || last.ms >= SLOW_MS) });
  }
}
