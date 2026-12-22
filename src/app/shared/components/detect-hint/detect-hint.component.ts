import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';
import { PasteHint } from '../../services/paste-hint.service';
import type { Detection } from '../../utils/detect-input';

/**
 * "Looks like a JWT. Open in JWT" with one button per fitting tool and a dismiss button. Shown inline above a
 * tool, or floating at the bottom of the page after a paste outside any field. It never takes focus.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-detect-hint',
  templateUrl: './detect-hint.component.html',
  styleUrls: ['./detect-hint.component.scss'],
  imports: [TranslatePipe, TuiButton, TuiIcon],
  host: { '[class.floating]': 'floating()' },
})
export class DetectHintComponent {
  readonly hint = input.required<PasteHint>();
  readonly floating = input(false, { transform: booleanAttribute });
  readonly open = output<Detection>();
  readonly dismiss = output<void>();

  protected readonly kind = computed(() => this.hint().detections[0]?.kind ?? 'json');
}
