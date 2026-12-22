import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadingService } from '../../services/loading.service';

/** A thin bar across the top of the page while a route or a request is taking more than a moment. */
@Component({
  selector: 'app-loading-bar',
  templateUrl: './loading-bar.component.html',
  styleUrl: './loading-bar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
})
export class LoadingBarComponent {
  protected readonly loading = inject(LoadingService);
}
