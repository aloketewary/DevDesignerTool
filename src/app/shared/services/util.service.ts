import { TranslateService } from '@ngx-translate/core';
import { Injectable, inject } from '@angular/core';
import { TuiNotificationService } from '@taiga-ui/core';
@Injectable({
  providedIn: 'root'
})
export class UtilService {
  private notifications = inject(TuiNotificationService);
  private transService = inject(TranslateService);

  copyMessage(val: string) {
    const copyText = this.transService.instant('APP.COPY.SUCCESSFULL_MSG');
    const done = () => this.showMessage(val + ' ' + copyText);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(val).then(done, () => this.legacyCopy(val) && done());
    } else if (this.legacyCopy(val)) {
      done();
    }
  }

  private legacyCopy(val: string): boolean {
    const selBox = document.createElement('textarea');
    selBox.style.position = 'fixed';
    selBox.style.left = '0';
    selBox.style.top = '0';
    selBox.style.opacity = '0';
    selBox.value = val;
    document.body.appendChild(selBox);
    selBox.focus();
    selBox.select();
    try {
      return document.execCommand('copy');
    } finally {
      document.body.removeChild(selBox);
    }
  }

  /** Short toast that closes on its own after two seconds. */
  showMessage(message: string) {
    this.notifications.open(message, { autoClose: 2000 }).subscribe();
  }
}
