import { TranslateService } from '@ngx-translate/core';

import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Injectable({
  providedIn: 'root'
})
export class UtilService {
  private snackBar = inject(MatSnackBar);
  private transService = inject(TranslateService);


  copyMessage(val: string) {
    const copyText = this.transService.instant('APP.COPY.SUCCESSFULL_MSG');
    const done = () => this.openSnackBar(val + ' ' + copyText);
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

  openSnackBar(message: string, action?: string) {
    this.snackBar.open(message, action, {
      duration: 2000,
    });
  }
}
