import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TuiButton } from '@taiga-ui/core';

export interface ChoiceOption {
  readonly id: string;
  readonly label: string;
}

/** A labelled row of buttons where exactly one is chosen. Wraps on narrow screens, unlike a segmented control. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-choice-group',
  templateUrl: './choice-group.component.html',
  styleUrls: ['./choice-group.component.scss'],
  imports: [TuiButton],
})
export class ChoiceGroupComponent {
  readonly label = input.required<string>();
  readonly options = input.required<readonly ChoiceOption[]>();
  readonly value = input.required<string>();
  readonly valueChange = output<string>();
}
