import { inject, Injectable } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { TuiNotificationService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { filter } from 'rxjs';
import { UpdatePromptComponent } from '../components/update-prompt/update-prompt.component';

/** Tells the user when a new version of the app has been downloaded and offers a reload. */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private swUpdate = inject(SwUpdate);
  private notifications = inject(TuiNotificationService);

  watch(): void {
    if (!this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates
      .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'))
      .subscribe(() => {
        // autoClose 0 keeps the prompt on screen until the user reloads or closes it.
        this.notifications
          .open(new PolymorpheusComponent(UpdatePromptComponent), { autoClose: 0, closable: true })
          .subscribe();
      });
  }
}
