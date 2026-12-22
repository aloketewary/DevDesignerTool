import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TuiRoot } from '@taiga-ui/core';
import { GlobalSearchComponent } from './search/global-search.component';
import { LoadingBarComponent } from './shared/components/loading-bar/loading-bar.component';
import { HeaderComponent } from './shared/components/header/header.component';
import { PasteHintComponent } from './shared/components/paste-hint/paste-hint.component';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';
import { SeoService } from './shared/services/seo.service';
import { ThemeService } from './shared/services/theme.service';
import { ToolShortcutsService } from './shared/services/tool-shortcuts.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GlobalSearchComponent, HeaderComponent, LoadingBarComponent, PasteHintComponent, RouterOutlet, SidebarComponent, TuiRoot],
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  focusMain(event: Event) {
    event.preventDefault();
    (document.getElementById('main-content') as HTMLElement | null)?.focus();
  }

  // Injected so the saved theme is applied on startup.
  private readonly theme = inject(ThemeService);
  // Injected so per-route meta tags follow navigation from the first page on.
  private readonly seo = inject(SeoService);
  // Injected so tools are remembered from the first page on.
  private readonly toolShortcuts = inject(ToolShortcutsService);
}
