import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { UtilService } from '../../../shared/services/util.service';
import { SchemaResult, validateAgainstSchema } from '../../../text-tools/utils/json-schema';
import {
  buildStructured, extractJson, STRUCTURED_EXAMPLE, STRUCTURED_TARGETS, StructuredResult, StructuredTarget,
} from '../../utils/structured-output';

interface Built {
  readonly result: StructuredResult | null;
  readonly error: string | null;
}

/** Wraps a JSON Schema in the request shape of OpenAI, Anthropic or Gemini, and checks a model reply against it. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-structured-output',
  host: { class: 'page' },
  templateUrl: './structured-output.component.html',
  styleUrls: ['./structured-output.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiTextfield],
})
export class StructuredOutputComponent {
  private readonly util = inject(UtilService);
  protected readonly targets = STRUCTURED_TARGETS;
  protected readonly schema = signal('');
  protected readonly target = signal<StructuredTarget>('openai-format');
  protected readonly name = signal('result');
  protected readonly description = signal('');
  protected readonly reply = signal('');
  protected readonly replyResult = signal<SchemaResult | null>(null);
  private checkRun = 0;

  protected readonly where = computed(() => this.targets.find(info => info.id === this.target())?.where ?? '');
  protected readonly built = computed<Built>(() => {
    if (!this.schema().trim()) {
      return { result: null, error: null };
    }
    try {
      return { result: buildStructured(this.schema(), this.target(), this.name(), this.description()), error: null };
    } catch (error) {
      return { result: null, error: error instanceof Error ? error.message : 'The schema could not be read.' };
    }
  });

  constructor() {
    // Checking a reply loads the validator on first use, so it runs asynchronously and only the newest answer is kept.
    effect(() => {
      const schema = this.schema();
      const reply = this.reply();
      const run = ++this.checkRun;
      if (!schema.trim() || !reply.trim()) {
        this.replyResult.set(null);
        return;
      }
      void validateAgainstSchema(schema, extractJson(reply)).then(result => run === this.checkRun && this.replyResult.set(result));
    });
  }

  protected setTarget(id: StructuredTarget): void {
    this.target.set(id);
  }

  protected useExample(): void {
    this.schema.set(STRUCTURED_EXAMPLE);
    this.reply.set('{"title": "Login fails on Safari", "priority": "urgent", "tags": []}');
  }

  protected copy(): void {
    const text = this.built().result?.text;
    if (text) {
      this.util.copyMessage(text);
    }
  }

  protected clear(): void {
    this.schema.set('');
    this.reply.set('');
  }
}
