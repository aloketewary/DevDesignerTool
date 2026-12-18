import { Observable } from 'rxjs';
import { Injectable, inject } from '@angular/core';
import { TuiDialogService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { PopColorsModel } from '../../palletes/model/popup-color.model';
import { ColorPopupsComponent } from '../components/color-popups/color-popups.component';

@Injectable({
  providedIn: 'root'
})
export class DialogService {
  private dialogs = inject(TuiDialogService);

  /** Opens the color picker. The popup sizes itself with CSS for desktop and mobile. */
  public openColorsPopup(isPrimaryColors: boolean): Observable<PopColorsModel> {
    return this.dialogs.open<PopColorsModel>(new PolymorpheusComponent(ColorPopupsComponent), {
      data: isPrimaryColors,
      size: 'l'
    });
  }
}
