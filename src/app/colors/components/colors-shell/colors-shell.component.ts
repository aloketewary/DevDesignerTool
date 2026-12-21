import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TuiButton } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

/** Frame for the color tools: a small section nav above the active tool. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colors-shell',
  host: { class: 'page' },
  templateUrl: './colors-shell.component.html',
  styleUrls: ['./colors-shell.component.scss'],
  imports: [PageHeaderComponent, RouterLink, RouterLinkActive, RouterOutlet, TuiButton]
})
export class ColorsShellComponent {
  readonly sections = [
    { path: 'inspector', label: 'Inspector' },
    { path: 'contrast', label: 'Contrast' },
    { path: 'generator', label: 'Generator' },
    { path: 'material', label: 'Material palette' }
  ];
}
