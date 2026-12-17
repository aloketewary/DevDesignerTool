import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiLink } from '@taiga-ui/core';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { UiService } from '../../../shared/services/ui.service';
import { AboutModel } from '../../model/about.model';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-about',
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss'],
  imports: [DatePipe, RouterLink, TranslatePipe, TuiLink, SkeletonComponent, StateMessageComponent]
})
export class AboutComponent {
  private uiService = inject(UiService);

  changelog = rxResource({ stream: () => this.uiService.getChangeLog(), defaultValue: [] as AboutModel[] });
}
