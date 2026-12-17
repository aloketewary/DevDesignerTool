import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from './shared/services/theme.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'app';

  // Injected so the saved theme is applied on startup.
  private readonly theme = inject(ThemeService);
}
