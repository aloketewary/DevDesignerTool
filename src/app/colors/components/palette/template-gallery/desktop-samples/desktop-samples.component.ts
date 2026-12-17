import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiIcon } from '@taiga-ui/core';

/** Desktop candidate screens. Colors come from the CSS custom properties set on the gallery. */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-desktop-samples',
    templateUrl: './desktop-samples.component.html',
    styleUrls: ['./desktop-samples.component.scss'],
    imports: [TuiIcon]
})
export class DesktopSamplesComponent {
  readonly codeSample = '.button {\n  background: var(--c-primary);\n  color: var(--c-on-primary);\n}';
}
