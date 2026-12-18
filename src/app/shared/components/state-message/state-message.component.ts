import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TuiButton, TuiIcon } from '@taiga-ui/core';

/** Error or empty state with an optional action such as Retry. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-state-message',
  templateUrl: './state-message.component.html',
  styleUrls: ['./state-message.component.scss'],
  imports: [TuiIcon, TuiButton],
  host: { '[attr.role]': 'kind() === "error" ? "alert" : null' }
})
export class StateMessageComponent {
  kind = input<'error' | 'empty'>('empty');
  heading = input.required<string>();
  description = input('');
  actionLabel = input('');
  action = output<void>();
}
