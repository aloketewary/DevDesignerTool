import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiPopup, TuiTitle } from '@taiga-ui/core';
import { TuiBadge, TuiDrawer } from '@taiga-ui/kit';
import { TuiAppBar, TuiHeader, TuiNavigation } from '@taiga-ui/layout';
import { catchError, map, of } from 'rxjs';
import packageJson from '../../../../../package.json';
import { MainTabs } from '../../model/main-tabs';
import { ThemeService } from '../../services/theme.service';
import { UiService } from '../../services/ui.service';
import { sectionIcon } from '../../utils/section-icons';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  imports: [
    RouterLink, RouterLinkActive, TranslatePipe,
    TuiAppBar, TuiBadge, TuiButton, TuiDrawer, TuiHeader, TuiNavigation, TuiPopup, TuiTitle,
  ]
})
export class HeaderComponent {
  private readonly uiService = inject(UiService);
  protected readonly theme = inject(ThemeService);

  protected readonly appVersion = packageJson.version;
  protected readonly open = signal(false);
  protected readonly tabs = toSignal(
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[]))),
    { initialValue: [] as MainTabs[] }
  );

  /** Below the desktop breakpoint the sections live in this drawer; above it the sidebar shows them. */
  protected readonly small = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959.98px)').pipe(map(state => state.matches)),
    { initialValue: false }
  );

  protected iconFor(href: string): string {
    return sectionIcon(href);
  }
}
