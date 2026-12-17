import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { IconsList, IconsProperty } from '../../models/icon-data';
import { IconUsageComponent } from '../icon-usage/icon-usage.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icon-bottom-sheet',
  template: '<app-icon-usage [icon]="data.icon" [listFor]="data.listFor" />',
  imports: [IconUsageComponent]
})
export class IconBottomSheetComponent {
  data = inject<{ icon: IconsProperty; listFor: IconsList }>(MAT_BOTTOM_SHEET_DATA);
}
