import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatTabLink, MatTabNav, MatTabNavPanel } from '@angular/material/tabs';
import { MatTooltip } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, filter, map, of, startWith } from 'rxjs';
import packageJson from '../../../../../package.json';
import { LanguageDataModel } from '../../model/language.model';
import { MainTabs } from '../../model/main-tabs';
import { ThemeService } from '../../services/theme.service';
import { UiService } from '../../services/ui.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  imports: [
    MatTabNav, MatTabLink, MatTooltip, MatIconButton, MatMenuTrigger, MatIcon, MatMenu, MatMenuItem, TranslatePipe, RouterLink
  ]
})
export class HeaderComponent {
  private router = inject(Router);
  private uiService = inject(UiService);
  private locale = inject(TranslateService);
  theme = inject(ThemeService);

  tabPanel = input.required<MatTabNavPanel>();

  readonly appVersion = packageJson.version;
  tabs = signal<Array<MainTabs>>([]);
  languageList = signal<Array<LanguageDataModel>>([]);
  currentLang = signal(this.locale.getCurrentLang() || '');

  private currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects),
      startWith(this.router.url)
    ),
    { initialValue: this.router.url }
  );

  activeTab = computed(() => {
    const path = this.currentUrl().split(/[?#]/)[0];
    return this.tabs().find(tab => path === `/${tab.href}` || path.startsWith(`/${tab.href}/`)) ?? null;
  });

  constructor() {
    this.uiService.getMainTabs().pipe(catchError(() => of([] as MainTabs[])), takeUntilDestroyed()).subscribe(tabs => this.tabs.set(tabs));
    this.uiService.getLanguageData().pipe(takeUntilDestroyed()).subscribe(languages => this.languageList.set(languages));
  }

  changeTheme() {
    this.theme.toggle();
  }

  selectLanguage(language: string): void {
    this.locale.use(language).subscribe(() => this.currentLang.set(language));
    localStorage.setItem('defaultLocale', language);
  }
}
