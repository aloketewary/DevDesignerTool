import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Frame for the color tools: a small section nav above the active tool. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colors-shell',
  templateUrl: './colors-shell.component.html',
  styleUrls: ['./colors-shell.component.scss'],
  imports: [RouterLink, RouterLinkActive, RouterOutlet]
})
export class ColorsShellComponent {
  readonly sections = [
    { path: 'inspector', label: 'Inspector' },
    { path: 'contrast', label: 'Contrast' },
    { path: 'generator', label: 'Generator' },
    { path: 'material', label: 'Material palette' }
  ];
}
