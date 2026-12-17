import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiHint, TuiIcon, TuiTitle } from '@taiga-ui/core';
import { SafeSvgPipe } from '../../safe-svg.pipe';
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
  imports: [TuiButton, TuiHint, TuiIcon, TuiTitle, TranslatePipe, SafeSvgPipe]
})
export class IconUsageComponent {
  private uiService = inject(UiService);
  private util = inject(UtilService);

  icon = input.required<IconsProperty>();
  listFor = input.required<IconsList>();

  isFontAwesome = computed(() => this.listFor().format === 'fa');
  isSvg = computed(() => this.listFor().format === 'svg');

  faMarkup = computed(() => `<i class="fa ${this.icon().ligature}" aria-hidden="true"></i>`);

  rows = computed<Array<UsageRow>>(() => {
    const ligature = this.icon().ligature;
    if (this.isSvg()) {
      return [
        { title: ligature, hint: 'Icon name', copyValue: ligature, strong: true },
        { title: 'Inline SVG', hint: 'Markup that inherits the text color', copyValue: this.icon().svg ?? '' }
      ];
    }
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
    if (this.isSvg()) {
      // The collection already holds the markup, so the download needs no network request.
      downloadBlob(new Blob([this.icon().svg ?? ''], { type: 'image/svg+xml' }), `${name}.svg`);
      return;
    }
    this.uiService.downloadIcon(name).subscribe({
      next: data => downloadBlob(data, `${name}.svg`),
      error: () => this.util.openSnackBar(`Could not download ${name}.svg`)
    });
  }
}
