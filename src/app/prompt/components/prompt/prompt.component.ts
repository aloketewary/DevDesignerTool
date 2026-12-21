import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiTextarea } from '@taiga-ui/kit';
import { TuiButton, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { UtilService } from '../../../shared/services/util.service';
import { buildPrompt, PROMPT_TASKS, PromptTaskId } from '../../utils/prompt-builder';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

/** Turns a short request into a structured prompt for an AI assistant. Runs fully in the browser. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-prompt',
  host: { class: 'page' },
  templateUrl: './prompt.component.html',
  styleUrls: ['./prompt.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiTextarea, TuiTextfield, TuiTitle, StateMessageComponent]
})
export class PromptComponent {
  private util = inject(UtilService);

  readonly tasks = PROMPT_TASKS;
  readonly task = signal<PromptTaskId>('ui-revamp');
  readonly request = signal('');
  readonly context = signal('');
  readonly constraints = signal('');

  /** The copy and preview are only useful once the user has said what they need. */
  readonly ready = computed(() => this.request().trim().length > 0);
  readonly prompt = computed(() => buildPrompt({
    task: this.task(),
    request: this.request(),
    context: this.context(),
    constraints: this.constraints()
  }));

  selectTask(id: PromptTaskId) {
    this.task.set(id);
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(this.prompt());
      this.util.showMessage('Prompt copied');
    } catch {
      this.util.showMessage('Could not copy. Select the prompt text and copy it manually.');
    }
  }
}
