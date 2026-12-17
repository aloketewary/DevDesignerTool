import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { AboutModel } from '../../model/about.model';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-about',
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss'],
  imports: [DatePipe, TranslatePipe]
})
export class AboutComponent {
  /** Bound from the route's `about` resolver data. */
  about = input<Array<AboutModel>>([]);
}
