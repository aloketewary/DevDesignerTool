import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TuiLink } from '@taiga-ui/core';

/** Shared frame for the About sub-pages (terms, privacy, licences). The page body is projected. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-legal-page',
  templateUrl: './legal-page.component.html',
  styleUrls: ['./legal-page.component.scss'],
  imports: [RouterLink, TuiLink]
})
export class LegalPageComponent {
  heading = input.required<string>();
}
