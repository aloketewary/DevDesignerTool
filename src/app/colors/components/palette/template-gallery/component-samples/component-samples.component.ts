import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';

/** Component states: form controls, feedback and status markers. Colors come from the gallery custom properties. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-component-samples',
    templateUrl: './component-samples.component.html',
    styleUrls: ['./component-samples.component.scss'],
    imports: [TuiIcon]
})
export class ComponentSamplesComponent { }
