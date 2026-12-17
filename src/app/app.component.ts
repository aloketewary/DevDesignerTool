import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatTabNavPanel } from '@angular/material/tabs';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './shared/components/header/header.component';
import { ThemeService } from './shared/services/theme.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HeaderComponent, MatTabNavPanel, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  focusMain(event: Event) {
    event.preventDefault();
    (document.getElementById('main-content') as HTMLElement | null)?.focus();
  }

  // Injected so the saved theme is applied on startup.
  private readonly theme = inject(ThemeService);
}
