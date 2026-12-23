import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TuiButton } from '@taiga-ui/core';
import { TuiSegmented } from '@taiga-ui/kit';
import { UtilService } from '../../../shared/services/util.service';

export interface OutputFormat {
  readonly id: string;
  readonly label: string;
}

/** The code box every frontend tool ends with: an optional format switch, a Copy button and the code. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-code-output',
  templateUrl: './code-output.component.html',
  styleUrls: ['./code-output.component.scss'],
  imports: [TuiButton, TuiSegmented],
})
export class CodeOutputComponent {
  private readonly util = inject(UtilService);

  readonly code = input.required<string>();
  readonly label = input('Output');
  /** Leave empty for a tool with one output. */
  readonly formats = input<readonly OutputFormat[]>([]);
  readonly format = input('');
  readonly formatChange = output<string>();
  /** Shows only this many characters when the code is longer, for long Base64. Copy still gives all of it. 0 shows everything. */
  readonly limit = input(0);

  protected readonly shown = computed(() => {
    const text = this.code();
    const max = this.limit();
    return max > 0 && text.length > max ? `${text.slice(0, max)}\n... ${(text.length - max).toLocaleString('en-US')} more characters. Copy gives the whole text.` : text;
  });

  protected readonly index = computed(() => Math.max(0, this.formats().findIndex(item => item.id === this.format())));

  protected pick(index: number): void {
    this.formatChange.emit(this.formats()[index].id);
  }

  protected copy(): void {
    this.util.copyMessage(this.code());
  }
}
