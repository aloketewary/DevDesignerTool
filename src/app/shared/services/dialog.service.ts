import { Observable } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { PopColorsModel } from '../../palletes/model/popup-color.model';
import { ColorPopupsComponent } from '../components/color-popups/color-popups.component';

@Injectable({
  providedIn: 'root'
})
export class DialogService {
  private dialog = inject(MatDialog);
  private breakpoints = inject(BreakpointObserver);


  public openColorsPopup(_isPrimaryColors: boolean): Observable<PopColorsModel> {
    let widthData = '50vw';
    let heightData = '80vh';
    if (this.breakpoints.isMatched('(max-width: 959.98px)')) {
      widthData = '100vw';
      heightData = '100vh';
    }
    let dialogRef: MatDialogRef<ColorPopupsComponent>;
    dialogRef = this.dialog.open(ColorPopupsComponent, { disableClose: false,  minWidth: widthData, height: heightData });

    dialogRef.componentInstance.isPrimaryColors = _isPrimaryColors;
    return dialogRef.afterClosed();
  }
}
