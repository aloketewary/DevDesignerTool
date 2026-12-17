import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {
  MatListItem, MatListItemIcon, MatListItemLine, MatListItemMeta, MatListItemTitle, MatListSubheaderCssMatStyler,
  MatList
} from '@angular/material/list';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { ConfigLoaderService } from '../../../config-loader.service';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { downloadBlob } from '../../../shared/utils/download';
import { IconsList, IconsProperty } from '../../models/icon-data';

export interface UsageRow {
  title: string;
  hint: string;
  copyValue: string;
  strong?: boolean;
}

/** Copyable snippets and downloads for one selected icon. Used by the side panel and the mobile bottom sheet. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icon-usage',
  templateUrl: './icon-usage.component.html',
  styleUrls: ['./icon-usage.component.scss'],
  imports: [
    MatList, MatListSubheaderCssMatStyler, MatListItem, MatListItemIcon, MatListItemTitle, MatListItemLine,
    MatListItemMeta, MatIcon, MatIconButton, MatTooltip, TranslatePipe
  ]
})
export class IconUsageComponent {
  private config = inject(ConfigLoaderService).getConfigData();
  private uiService = inject(UiService);
  private util = inject(UtilService);

  icon = input.required<IconsProperty>();
  listFor = input.required<IconsList>();

  isFontAwesome = computed(() => this.listFor().for === this.config['ICONS_NAME_FA']);

  faMarkup = computed(() => `<i class="fa ${this.icon().ligature}" aria-hidden="true"></i>`);

  rows = computed<Array<UsageRow>>(() => {
    const ligature = this.icon().ligature;
    const snippet = this.isFontAwesome()
      ? `<i class="fa ${ligature}" aria-hidden="true"></i>`
      : `<i class="material-icons">${ligature}</i>`;
    return [
      { title: snippet, hint: 'For modern browsers', copyValue: snippet },
      { title: snippet, hint: 'For older browsers', copyValue: snippet },
      { title: ligature, hint: 'Only icon name', copyValue: ligature, strong: true }
    ];
  });

  copy(value: string) {
    this.util.copyMessage(value);
  }

  downloadSvg() {
    const name = this.icon().ligature;
    this.uiService.downloadIcon(name).subscribe({
      next: data => downloadBlob(data, `${name}.svg`),
      error: () => this.util.openSnackBar(`Could not download ${name}.svg`)
    });
  }
}
