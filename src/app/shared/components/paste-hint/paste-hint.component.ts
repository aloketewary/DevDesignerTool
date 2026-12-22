import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { PasteHintService } from '../../services/paste-hint.service';
import { DetectHintComponent } from '../detect-hint/detect-hint.component';

/** Listens for a paste on the page itself and floats a suggestion when the text fits one of the tools. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-paste-hint',
  template: `
    @if (service.hint(); as hint) {
      <app-detect-hint floating [hint]="hint" (open)="service.open($event, hint.text)" (dismiss)="service.dismiss()" />
    }
  `,
  imports: [DetectHintComponent],
})
export class PasteHintComponent {
  protected readonly service = inject(PasteHintService);

  @HostListener('document:paste', ['$event'])
  protected onPaste(event: ClipboardEvent): void {
    this.service.handleGlobalPaste(event);
  }
}
