import { ChangeDetectionStrategy, Component, inject, input, OnDestroy, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { UtilService } from '../../services/util.service';

export interface CopyRow {
  label: string;
  value: string;
}

/** A list of labelled values; activating a row copies its value and shows a check for a moment. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-copy-rows',
  templateUrl: './copy-rows.component.html',
  styleUrls: ['./copy-rows.component.scss'],
  imports: [MatIcon, TranslatePipe]
})
export class CopyRowsComponent implements OnDestroy {
  private util = inject(UtilService);
  private timer: ReturnType<typeof setTimeout>;

  rows = input.required<readonly CopyRow[]>();
  copiedLabel = signal<string | null>(null);

  copy(row: CopyRow) {
    this.util.copyMessage(row.value);
    this.copiedLabel.set(row.label);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.copiedLabel.set(null), 1500);
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
