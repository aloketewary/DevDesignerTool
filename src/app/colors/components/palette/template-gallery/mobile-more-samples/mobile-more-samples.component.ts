import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';

/** More mobile candidate screens. Colors come from the CSS custom properties set on the gallery. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-mobile-more-samples',
    templateUrl: './mobile-more-samples.component.html',
    styleUrls: ['./mobile-more-samples.component.scss'],
    imports: [TuiIcon]
})
export class MobileMoreSamplesComponent { }
