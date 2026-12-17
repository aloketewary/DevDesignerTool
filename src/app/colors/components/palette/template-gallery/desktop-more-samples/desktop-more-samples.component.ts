import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';

/** Desktop bar values, as a percentage of the tallest bar. Colors use the palette custom properties. */
export interface ChartBar {
  day: string;
  height: number;
}

/** More desktop candidate screens. Colors come from the CSS custom properties set on the gallery. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-desktop-more-samples',
    templateUrl: './desktop-more-samples.component.html',
    styleUrls: ['./desktop-more-samples.component.scss'],
    imports: [TuiIcon]
})
export class DesktopMoreSamplesComponent {
  readonly bars: ChartBar[] = [
    { day: 'Mon', height: 45 }, { day: 'Tue', height: 70 }, { day: 'Wed', height: 55 },
    { day: 'Thu', height: 90 }, { day: 'Fri', height: 65 }, { day: 'Sat', height: 35 }, { day: 'Sun', height: 50 }
  ];

  readonly meters = [
    { label: 'Contrast AA', value: 92 },
    { label: 'Exports', value: 64 },
    { label: 'Tokens synced', value: 38 }
  ];
}
