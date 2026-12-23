import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ToolTabGroup, ToolTabsComponent } from '../../../shared/components/tool-tabs/tool-tabs.component';
/** Frame for the color tools: grouped tabs above the active tool. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-colors-shell',
  host: { class: 'page' },
  templateUrl: './colors-shell.component.html',
  styleUrls: ['./colors-shell.component.scss'],
  imports: [PageHeaderComponent, ToolTabsComponent, RouterOutlet]
})
export class ColorsShellComponent {
  readonly groups: readonly ToolTabGroup[] = [
    {
      label: 'Check',
      tabs: [
        { id: 'inspector', label: 'Inspector', icon: '@tui.pipette', link: '/colors/inspector' },
        { id: 'contrast', label: 'Contrast', icon: '@tui.contrast', link: '/colors/contrast' },
        { id: 'vision', label: 'Color blindness', icon: '@tui.eye', link: '/colors/vision' }
      ]
    },
    {
      label: 'Create',
      tabs: [
        { id: 'generator', label: 'Generator', icon: '@tui.wand-sparkles', link: '/colors/generator' },
        { id: 'material', label: 'Material palette', icon: '@tui.swatch-book', link: '/colors/material' }
      ]
    }
  ];
}
