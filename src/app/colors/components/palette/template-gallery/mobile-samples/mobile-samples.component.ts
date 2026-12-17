import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';

/** Mobile candidate screens. Colors come from the CSS custom properties set on the gallery. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-mobile-samples',
    templateUrl: './mobile-samples.component.html',
    styleUrls: ['./mobile-samples.component.scss'],
    imports: [TuiIcon]
})
export class MobileSamplesComponent {
  readonly products = [
    { name: 'Canvas tote', icon: 'shopping-bag', price: '$24' },
    { name: 'Desk lamp', icon: 'lightbulb', price: '$58' },
    { name: 'Notebook', icon: 'book-open', price: '$12' },
    { name: 'Ceramic mug', icon: 'coffee', price: '$9' }
  ];
}
