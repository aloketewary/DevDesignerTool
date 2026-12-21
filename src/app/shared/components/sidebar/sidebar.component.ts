import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiNavigation } from '@taiga-ui/layout';
import { catchError, map, of } from 'rxjs';
import packageJson from '../../../../../package.json';
import { MainTabs } from '../../model/main-tabs';
import { UiService } from '../../services/ui.service';
import { groupTabs } from '../../utils/section-groups';
import { sectionIcon } from '../../utils/section-icons';

/** Desktop navigation: a collapsible Taiga sidebar with the main sections. Renders nothing on small screens. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  imports: [RouterLink, TranslatePipe, TuiNavigation],
  styleUrls: ['./sidebar.component.scss'],
})
export class SidebarComponent {
  private readonly uiService = inject(UiService);

  protected readonly desktop = toSignal(
    inject(BreakpointObserver).observe('(min-width: 960px)').pipe(map(state => state.matches)),
    { initialValue: true }
  );

  protected readonly expanded = signal(true);

  protected readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  protected readonly groups = computed(() => groupTabs(this.tabs()));
  protected readonly appVersion = packageJson.version;

  protected iconFor(href: string): string {
    return sectionIcon(href);
  }

  protected toggle(): void {
    this.expanded.update(value => !value);
  }
}
