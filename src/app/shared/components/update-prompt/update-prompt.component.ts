import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiButton } from '@taiga-ui/core';

/** Body of the "new version" notification. Reloading loads the release the service worker downloaded. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-update-prompt',
  templateUrl: './update-prompt.component.html',
  styleUrls: ['./update-prompt.component.scss'],
  imports: [TuiButton]
})
export class UpdatePromptComponent {
  reload(): void {
    document.location.reload();
  }
}
