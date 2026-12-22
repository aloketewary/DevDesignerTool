import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiTextarea } from '@taiga-ui/kit';
import { TuiButton, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';
import { UtilService } from '../../../shared/services/util.service';
import { buildPrompt, PROMPT_TASKS, PromptTaskId } from '../../utils/prompt-builder';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { ToolTabGroup, ToolTabsComponent } from '../../../shared/components/tool-tabs/tool-tabs.component';

const TASK_ICONS: Readonly<Record<PromptTaskId, string>> = {
  'new-feature': '@tui.sparkles',
  'ui-revamp': '@tui.palette',
  tests: '@tui.flask-conical',
  'bug-fix': '@tui.bug',
  'code-review': '@tui.search-code',
  explain: '@tui.book-open'
};
/** Which task types sit together in the picker. */
const TASK_GROUPS: readonly { readonly label: string; readonly ids: readonly PromptTaskId[] }[] = [
  { label: 'Build', ids: ['new-feature', 'ui-revamp', 'tests'] },
  { label: 'Check and fix', ids: ['bug-fix', 'code-review', 'explain'] }
];
/** Turns a short request into a structured prompt for an AI assistant. Runs fully in the browser. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-prompt',
  host: { class: 'page' },
  templateUrl: './prompt.component.html',
  styleUrls: ['./prompt.component.scss'],
  imports: [PageHeaderComponent, ToolTabsComponent, FormsModule, TuiButton, TuiTextarea, TuiTextfield, TuiTitle, StateMessageComponent]
})
export class PromptComponent {
  private util = inject(UtilService);

  readonly taskGroups: readonly ToolTabGroup[] = TASK_GROUPS.map(group => ({
    label: group.label,
    tabs: group.ids.map(id => ({ id, label: PROMPT_TASKS.find(task => task.id === id)?.label ?? id, icon: TASK_ICONS[id] }))
  }));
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

  selectTask(id: string) {
    this.task.set(id as PromptTaskId);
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
