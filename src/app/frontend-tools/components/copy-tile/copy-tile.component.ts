import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { UtilService } from '../../../shared/services/util.service';

/** One result: a small label over a value. Clicking it copies the value. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-copy-tile',
  template: `
    <button type="button" class="tile" [attr.aria-label]="label() + ': ' + value() + ', Copy'" (click)="copy()">
      <span class="tile-label">{{ label() }}</span><span class="tile-value">{{ value() }}</span>
    </button>
  `,
  styleUrls: ['./copy-tile.component.scss'],
})
export class CopyTileComponent {
  private readonly util = inject(UtilService);

  readonly label = input.required<string>();
  readonly value = input.required<string>();

  protected copy(): void {
    this.util.copyMessage(this.value());
  }
}
