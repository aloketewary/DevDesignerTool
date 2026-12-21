import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TuiLink } from '@taiga-ui/core';
import { LegalPageComponent } from '../legal-page/legal-page.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page' },
  selector: 'app-privacy',
  templateUrl: './privacy.component.html',
  imports: [LegalPageComponent, TuiLink]
})
export class PrivacyComponent {}
