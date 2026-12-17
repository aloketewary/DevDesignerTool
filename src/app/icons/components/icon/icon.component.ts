import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiSheetDialog } from '@taiga-ui/addon-mobile';
import {
  TuiButton, TuiCell, TuiDataList, TuiDropdown, TuiDropdownOpen, TuiHint, TuiInput, TuiOption, TuiTextfield, TuiTitle
} from '@taiga-ui/core';
import { TuiCardMedium, TuiHeader } from '@taiga-ui/layout';
import { map } from 'rxjs';
import { ConfigLoaderService } from '../../../config-loader.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { UiService } from '../../../shared/services/ui.service';
import { filterByTerm } from '../../../shared/utils/search';
import { IconData, IconsList, IconsProperty } from '../../models/icon-data';
import { IconUsageComponent } from '../icon-usage/icon-usage.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icons',
  templateUrl: './icon.component.html',
  styleUrls: ['./icon.component.scss'],
  imports: [
    TuiCardMedium, TuiHeader, TuiTitle, TuiButton, TuiCell, TuiHint, TuiTextfield, TuiInput, FormsModule,
    TuiDropdown, TuiDropdownOpen, TuiDataList, TuiOption, TuiSheetDialog,
    TranslatePipe, IconUsageComponent, SkeletonComponent, StateMessageComponent
  ]
})
export class IconComponent {
  private uiService = inject(UiService);
  private config = inject(ConfigLoaderService).getConfigData();

  readonly isSmallDevice = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959.98px)').pipe(map(state => state.matches)),
    { initialValue: false }
  );

  iconsList = rxResource({ stream: () => this.uiService.getIconsList(), defaultValue: [] as IconsList[] });
  /** Collections once loaded; empty while loading or after an error. */
  readonly collections = computed(() => this.iconsList.hasValue() ? this.iconsList.value() : []);
  selectedIconList = linkedSignal<IconsList>(() => this.collections()[0] ?? new IconsList());

  iconData = rxResource({
    params: () => this.collections().length ? this.selectedIconList() : undefined,
    stream: ({ params }) => this.uiService.getIconsData(
      params.for === this.config['ICONS_NAME_FA'] ? this.config['FA_ICONS_DATA_URL'] : this.config['ICONS_DATA_URL']
    ),
    defaultValue: [] as IconData[]
  });

  selectedIcon = signal<IconsProperty>(new IconsProperty());
  searchVal = signal('');
  /** Collection picker dropdown on small screens. */
  readonly menuOpen = signal(false);
  /** Bottom sheet with the usage details on small screens. */
  readonly sheetOpen = signal(false);
  readonly sheetOptions = computed(() => ({ label: this.selectedIcon().name || this.selectedIcon().ligature }));

  readonly isFontAwesomeList = computed(() => this.selectedIconList().for === this.config['ICONS_NAME_FA']);
  readonly isMdiList = computed(() => this.selectedIconList().for === this.config['ICONS_NAME_MDI']);

  /** Categories narrowed to the icons matching the search term; empty categories are dropped. */
  readonly categories = computed(() => (this.iconData.hasValue() ? this.iconData.value() : [])
    .map(category => ({ ...category, icons: filterByTerm(category.icons, ['keywords', 'name', 'ligature'], this.searchVal()) }))
    .filter(category => category.icons.length > 0));

  /** Icons visible after the search filter, shown in the page header. */
  readonly totalIcons = computed(() => this.categories().reduce((sum, category) => sum + category.icons.length, 0));

  selectList(list: IconsList) {
    this.selectedIcon.set(new IconsProperty());
    this.selectedIconList.set(list);
  }

  selectIcon(icon: IconsProperty) {
    const next = this.selectedIcon() !== icon ? icon : new IconsProperty();
    this.selectedIcon.set(next);
    if (next.name && this.isSmallDevice()) {
      this.sheetOpen.set(true);
    }
  }
}
