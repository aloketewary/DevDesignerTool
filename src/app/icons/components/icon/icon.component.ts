import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatIconButton } from '@angular/material/button';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatIcon } from '@angular/material/icon';
import { MatFormField, MatInput, MatSuffix } from '@angular/material/input';
import { MatListItem, MatListItemLine, MatListItemTitle, MatNavList } from '@angular/material/list';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatToolbar } from '@angular/material/toolbar';
import { MatTooltip } from '@angular/material/tooltip';
import { Title } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { ConfigLoaderService } from '../../../config-loader.service';
import { LoaderComponent } from '../../../shared/components/loader/loader.component';
import { SearchPipe } from '../../../shared/pipe/search.pipe';
import { UiService } from '../../../shared/services/ui.service';
import { IconData, IconsList, IconsProperty } from '../../models/icon-data';
import { IconBottomSheetComponent } from '../icon-bottom-sheet/icon-bottom-sheet.component';
import { IconUsageComponent } from '../icon-usage/icon-usage.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icons',
  templateUrl: './icon.component.html',
  styleUrls: ['./icon.component.scss'],
  imports: [
    LoaderComponent, MatCard, MatCardContent, MatNavList, MatListItem, MatListItemTitle, MatListItemLine, MatToolbar,
    MatIcon, MatIconButton, MatTooltip, MatProgressBar, MatFormField, MatInput, MatSuffix, FormsModule,
    MatMenuTrigger, MatMenu, MatMenuItem, SearchPipe, TranslatePipe, IconUsageComponent
  ]
})
export class IconComponent implements OnInit {
  private uiService = inject(UiService);
  private bottomSheet = inject(MatBottomSheet);
  private titleService = inject(Title);
  private config = inject(ConfigLoaderService).getConfigData();

  readonly isSmallDevice = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959.98px)').pipe(map(state => state.matches)),
    { initialValue: false }
  );

  isLoading = signal(true);
  iconsLoading = signal(true);
  iconsList = signal<Array<IconsList>>([]);
  selectedIconList = signal<IconsList>(new IconsList());
  icons = signal<Array<IconData>>([]);
  selectedIcon = signal<IconsProperty>(new IconsProperty());
  searchVal = signal('');

  readonly isMaterialList = computed(() => this.selectedIconList().for === this.config['ICONS_NAME_MATERIAL']);
  readonly isFontAwesomeList = computed(() => this.selectedIconList().for === this.config['ICONS_NAME_FA']);
  readonly isMdiList = computed(() => this.selectedIconList().for === this.config['ICONS_NAME_MDI']);

  ngOnInit() {
    this.titleService.setTitle(`${this.config['PROJECT_NAME']} | Icons Library`);
    this.uiService.getIconsList().subscribe(list => {
      this.iconsList.set(list ?? []);
      this.selectedIconList.set(list?.[0] ?? new IconsList());
      this.isLoading.set(false);
      this.loadIcons();
    });
  }

  selectList(list: IconsList) {
    this.iconsLoading.set(true);
    this.selectedIconList.set(list);
    this.selectedIcon.set(new IconsProperty());
    this.loadIcons();
  }

  selectIcon(icon: IconsProperty) {
    const next = this.selectedIcon() !== icon ? icon : new IconsProperty();
    this.selectedIcon.set(next);
    if (next.name && this.isSmallDevice()) {
      this.bottomSheet.open(IconBottomSheetComponent, { data: { icon: next, listFor: this.selectedIconList() } });
    }
  }

  private loadIcons() {
    const url = this.isFontAwesomeList() ? this.config['FA_ICONS_DATA_URL'] : this.config['ICONS_DATA_URL'];
    this.uiService.getIconsData(url).subscribe(icons => {
      this.icons.set(icons ?? []);
      this.iconsLoading.set(false);
    });
  }
}
