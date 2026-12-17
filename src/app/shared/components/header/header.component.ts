import { LanguageDataModel } from './../../model/language.model';
import { TranslateService, TranslatePipe } from '@ngx-translate/core';
import { ConfigLoaderService } from 'src/app/config-loader.service';

import { animate, style, transition, trigger } from '@angular/animations';
import { ScrollDispatcher } from '@angular/cdk/overlay';
import { MatTabNavPanel, MatTabNav, MatTabLink } from '@angular/material/tabs';
import { ChangeDetectionStrategy, Component, Input, NgZone, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';

import { Config } from '../../../models/config';
import { Constants } from '../../class/constants';
import { StateManager } from '../../class/state-manager';
import { ThemeService } from '../../services/theme.service';
import { MainTabs } from '../../model/main-tabs';
import { UiService } from '../../services/ui.service';
import { NgFor, NgIf } from '@angular/common';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatIcon } from '@angular/material/icon';

import packageJson from '../../../../../package.json';
@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-header',
    templateUrl: './header.component.html',
    styleUrls: ['./header.component.scss'],
    animations: [
        trigger('enterAnimation', [
            transition(':enter', [
                style({ transform: 'translateX(100%)', opacity: 0 }),
                animate('500ms', style({ transform: 'translateX(0)', opacity: 1 }))
            ]),
            transition(':leave', [
                style({ transform: 'translateX(0)', opacity: 1 }),
                animate('500ms', style({ transform: 'translateX(100%)', opacity: 0 }))
            ])
        ])
    ],
    imports: [MatTabNav, NgFor, MatTabLink, MatTooltip, NgIf, MatIconButton, MatMenuTrigger, MatIcon, MatMenu, MatMenuItem, TranslatePipe]
})
export class HeaderComponent implements OnInit {
  @Input() tabPanel: MatTabNavPanel;
  asyncTabs: MainTabs[];
  private config: Config;
  currentUrl: string;
  private readonly SHRINK_TOP_SCROLL_POSITION = 15;
  shrinkToolbar = false;
  _appVersion = packageJson.version;
  languageList: Array<LanguageDataModel>;
  constructor(
    private route: Router,
    public state: StateManager,
    configLoader: ConfigLoaderService,
    private uiService: UiService,
    private scrollDispatcher: ScrollDispatcher,
    private ngZone: NgZone,
    public locale: TranslateService,
    public theme: ThemeService
  ) {
    this.config = configLoader.getConfigData();
    this.languageList = new Array<LanguageDataModel>(0);
  }

  get lang(): string {
    return this.locale.getCurrentLang() || '';
  }

  ngOnInit() {
    this.uiService.getMainTabs().subscribe((tabs: MainTabs[]) => {
      this.asyncTabs = tabs;
      const savedTab = localStorage.getItem(Constants.ACTIVE_TAB_KEY);
      const savedHref = savedTab ? JSON.parse(savedTab)?.href : null;
      const activeTab = tabs.find(refLink => refLink.href === savedHref);
      if (activeTab) {
        this.state.activeTab = activeTab;
      }
    });
    this.uiService.getLanguageData().subscribe(langData => this.languageList = langData);
    this.route.events.subscribe((_: NavigationEnd) => {
      this.currentUrl = this.currentUrl || _.url;
    });
    // this.scrollDispatcher.scrolled()
    //   .pipe(map((event: CdkScrollable) => this.getScrollPosition(event)))
    //   .subscribe(scrollTop => this.ngZone.run(() => this.shrinkToolbar = scrollTop > this.SHRINK_TOP_SCROLL_POSITION ? true : false));
  }

  gotoRoute(routelink: MainTabs) {
    this.state.activeTab = routelink;
    localStorage.setItem(Constants.ACTIVE_TAB_KEY, JSON.stringify(routelink));
    this.route.navigate([routelink.href]);
  }

  getScrollPosition(event) {
    if (event) {
      return event.getElementRef().nativeElement.scrollTop;
    } else {
      return window.scrollY;
    }
  }

  changeTheme() {
    this.theme.toggle();
  }

  selectLanguage(language: string): void {
    this.locale.use(language).subscribe();
    localStorage.setItem('defaultLocale', language);
  }
}
