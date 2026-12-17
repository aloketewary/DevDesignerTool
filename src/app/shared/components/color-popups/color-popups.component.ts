import { ConfigLoaderService } from 'src/app/config-loader.service';

import { ChangeDetectionStrategy, Component, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatDialogRef } from '@angular/material/dialog';

import { Config } from '../../../models/config';
import { PopColorsModel } from '../../../palletes/model/popup-color.model';
import { UiService } from '../../services/ui.service';


// WIP feature (hidden tab): state is still plain fields, so it stays on Eager change detection.
 
@Component({
    // WIP feature (hidden tab): state is still plain fields, so it stays on Eager change detection.
    // eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-color-popups',
    templateUrl: './color-popups.component.html',
    styleUrls: ['./color-popups.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: []
})
export class ColorPopupsComponent implements OnInit {
  dialogRef = inject<MatDialogRef<ColorPopupsComponent>>(MatDialogRef);
  private uiService = inject(UiService);
  private breakpoints = inject(BreakpointObserver);


  isPrimaryColors: boolean;
  config: Config;
  popupColorsList: Array<PopColorsModel>;
  constructor() {
    const configLoader = inject(ConfigLoaderService);

    this.config = configLoader.getConfigData();
    this.popupColorsList = new Array<PopColorsModel>(0);
  }

  ngOnInit() {
    this.uiService.getPopupColorsData().subscribe(async popupList => {
      await popupList.map((c) => {
        c.variations.forEach((val) => {
          const dataObj = new PopColorsModel();
          dataObj.color = c.color;
          if (val.isPrimary === this.isPrimaryColors) {
            dataObj.variations.push(val);
            this.popupColorsList.push(dataObj);
          }
        });

      });
      this.updateSize();
    });
  }

  updateSize() {
    if (this.breakpoints.isMatched('(max-width: 959.98px)')) {
      this.dialogRef.updateSize('100vw', '100vh');
    } else {
      this.dialogRef.updateSize('60vw', '80vh');
    }
  }

  selectedColor(selectedColor) {
    this.dialogRef.close(selectedColor);
  }
}
