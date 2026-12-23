import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton } from '@taiga-ui/core';
import { ChoiceGroupComponent, ChoiceOption } from '../../../frontend-tools/components/choice-group/choice-group.component';
import { CodeOutputComponent } from '../../../frontend-tools/components/code-output/code-output.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { receiveInput } from '../../../shared/services/tool-input.service';
import { addMissing, compareEnv, DEFAULT_ENV_OPTIONS, EnvFormatOptions, formatEnv, parseEnv } from '../../utils/env-file';

type Mode = 'format' | 'compare';
type Toggle = keyof EnvFormatOptions;

const MODES: readonly ChoiceOption[] = [{ id: 'format', label: 'Format and sort' }, { id: 'compare', label: 'Compare with .env.example' }];

const TOGGLES: readonly { readonly key: Toggle; readonly label: string; readonly hint: string }[] = [
  { key: 'sort', label: 'Sort A to Z', hint: 'Order the entries by name. A comment directly above an entry moves with it.' },
  { key: 'groupPrefix', label: 'Group by prefix', hint: 'With sorting, leave a blank line where the part before the first underscore changes, such as DB_ and API_.' },
  { key: 'dedupe', label: 'Remove duplicates', hint: 'Keep only the last entry for each name, which is the one a loader uses.' },
  { key: 'keepComments', label: 'Keep comments', hint: 'Turn off to remove every comment line and trailing comment.' },
  { key: 'stripExport', label: 'Remove "export"', hint: 'Write export KEY=value as KEY=value, the form Docker and most loaders expect.' },
];

const SAMPLE_ENV = `# Database
DB_PORT=5432
DB_HOST = localhost
export DB_NAME=app

# API
API_URL=https://api.example.com   # base url
API_KEY="s3cr3t value"
DB_PORT=5433
GREETING=hello world
`;

const SAMPLE_LOCAL = `API_URL=http://localhost:3000
API_KEY=
DEBUG=true
`;

const SAMPLE_EXAMPLE = `API_URL=https://api.example.com
API_KEY=
DB_HOST=localhost
DB_PORT=5432
`;

/** Tidies and sorts a .env file, and lists which names a .env lacks compared with its .env.example. Nothing leaves the browser. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-env-file',
  host: { class: 'page' },
  templateUrl: './env-file.component.html',
  styleUrls: ['./env-file.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, ChoiceGroupComponent, CodeOutputComponent],
})
export class EnvFileComponent {
  protected readonly modes = MODES;
  protected readonly toggles = TOGGLES;

  protected readonly mode = signal<Mode>('format');
  protected readonly input = signal(SAMPLE_ENV);
  protected readonly options = signal<EnvFormatOptions>(DEFAULT_ENV_OPTIONS);
  protected readonly envText = signal(SAMPLE_LOCAL);
  protected readonly exampleText = signal(SAMPLE_EXAMPLE);

  private readonly parsed = computed(() => parseEnv(this.input()));
  protected readonly issues = computed(() => this.parsed().issues);
  protected readonly formatted = computed(() => formatEnv(this.parsed(), this.options()));
  protected readonly entryCount = computed(() => this.parsed().entries.length);

  protected readonly diff = computed(() => compareEnv(this.envText(), this.exampleText()));
  protected readonly patched = computed(() => addMissing(this.envText(), this.exampleText()));
  protected readonly compareIssues = computed(() => [
    ...parseEnv(this.envText()).issues.filter(issue => issue.level === 'error').map(issue => ({ ...issue, file: '.env' })),
    ...parseEnv(this.exampleText()).issues.filter(issue => issue.level === 'error').map(issue => ({ ...issue, file: '.env.example' })),
  ]);
  protected readonly groups = computed(() => {
    const { missing, extra, empty } = this.diff();
    return [
      { id: 'missing', title: 'Missing from .env', hint: 'The example has these names, your .env does not.', names: missing },
      { id: 'empty', title: 'Empty in .env', hint: 'Your .env has these names but no value.', names: empty },
      { id: 'extra', title: 'Not in .env.example', hint: 'Your .env has these names, the example does not. Add them to the example if the app needs them.', names: extra },
    ];
  });
  protected readonly inSync = computed(() => {
    const { missing, extra, empty } = this.diff();
    return missing.length === 0 && extra.length === 0 && empty.length === 0;
  });

  constructor() {
    receiveInput(() => '/devops/env', incoming => {
      this.mode.set('format');
      this.input.set(incoming.text);
    });
  }

  protected pickMode(id: string): void {
    this.mode.set(id as Mode);
  }

  protected toggle(key: Toggle): void {
    this.options.update(options => ({ ...options, [key]: !options[key] }));
  }

  protected useSample(): void {
    this.input.set(SAMPLE_ENV);
  }

  protected useCompareSample(): void {
    this.envText.set(SAMPLE_LOCAL);
    this.exampleText.set(SAMPLE_EXAMPLE);
  }

  protected clearFormat(): void {
    this.input.set('');
  }

  protected clearCompare(): void {
    this.envText.set('');
    this.exampleText.set('');
  }
}
