import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TuiLink } from '@taiga-ui/core';
import { LegalPageComponent } from '../legal-page/legal-page.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'page' },
  selector: 'app-terms',
  templateUrl: './terms.component.html',
  imports: [LegalPageComponent, RouterLink, TuiLink]
})
export class TermsComponent {}
