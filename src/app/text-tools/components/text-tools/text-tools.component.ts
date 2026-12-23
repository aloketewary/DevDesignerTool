import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  linkedSignal,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Data, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiDataList, TuiDropdown, TuiFilterByInputPipe, TuiInput, TuiOption, TuiTextfield } from '@taiga-ui/core';
import { TuiChevron, TuiComboBox, TuiDataListWrapper, TuiSelect } from '@taiga-ui/kit';
import { map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { UtilService } from '../../../shared/services/util.service';
import { describeMode, formatOctal, Mode, ModeClass, modeFromNumber, parseMode } from '../../utils/chmod';
import { CURL_TARGETS, curlToCode, CurlTarget } from '../../utils/curl';
import { SchemaResult, validateAgainstSchema } from '../../utils/json-schema';
import { MOCK_MAX_COUNT, mockData } from '../../utils/mock-data';
import { checkBody, OpenApiExample, OpenApiOperation, OpenApiResult, OpenApiSpec, OpenApiTarget, readSpec } from '../../utils/openapi-check';
import { describeNumber, formatNumberInfo, NumberBase, parseNumber } from '../../utils/number-base';
import { DEFAULT_SQL, formatSql, SqlOptions } from '../../utils/sql';
import { Cost, costOf, CountTokens, countFor, formatUsd, loadCounter, minifyIfJson, ModelPrice, PRICE_LIST, Provider, PROVIDERS, TokenCount } from '../../utils/token-cost';
import { formatUrlParts, parseUrl } from '../../utils/url-parts';
import { CronFormat, CronZone, describeCron, formatRun, nextRuns, parseCron } from '../../utils/cron';
import { decodeJwt, describeTime, parseTime } from '../../utils/dev-tools';
import { groupColorClass, groupSegments, GroupSegment, RegexResponse } from '../../utils/regex-run';
import { analyzeRegex } from '../../utils/regex-analyze';
import { REGEX_PRESETS, RegexPreset } from '../../utils/regex-presets';
import { RegexRunner } from '../../utils/regex-runner';
import { firstLine, jsonToYaml, yamlToJson } from '../../utils/yaml';
import { CODE_LANGUAGES, CodeLanguage, CodeLanguageOption, jsonToCode } from '../../utils/json-to-code';
import { compareJson, DiffCell, DiffItem, foldRows, formatReport, JsonComparison } from '../../utils/json-compare';
import {
  base64Decode,
  base64Encode,
  DEFAULT_LINES,
  DEFAULT_SEPARATOR,
  formatJson,
  LineOptions,
  minifyJson,
  separate,
  SeparatorOptions,
  digest,
  DIGEST_ALGORITHMS,
  DigestAlgorithm,
  DigestFormat,
  transformLines,
  urlDecode,
  urlEncode,
  UuidVersion,
  uuids,
} from '../../utils/text-tools';
import { CronBuilderComponent } from '../cron-builder/cron-builder.component';
import { RegexDebuggerComponent } from '../regex-debugger/regex-debugger.component';
import { DetectHintComponent } from '../../../shared/components/detect-hint/detect-hint.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { PasteHint, PasteHintService } from '../../../shared/services/paste-hint.service';
import { receiveInput } from '../../../shared/services/tool-input.service';
import type { Detection } from '../../../shared/utils/detect-input';
import { SendTarget, sendTargets } from '../../../shared/utils/send-to';

export const TEXT_TOOLS = ['separator', 'lines', 'base64', 'url', 'sql', 'uuid', 'hash', 'jwt', 'time', 'cron', 'regex', 'urlparts', 'curl', 'numbers', 'chmod'] as const;
export const AI_TOOLS = ['tokens'] as const;
export const JSON_TOOLS = ['format', 'compare', 'schema', 'openapi', 'code', 'yaml', 'mock'] as const;
export type TextToolId = (typeof TEXT_TOOLS)[number] | (typeof JSON_TOOLS)[number] | (typeof AI_TOOLS)[number];

type Direction = 'encode' | 'decode';
type JsonMode = 'format' | 'minify';
type YamlDirection = 'toYaml' | 'toJson';
type JsonIndent = '2' | '4' | 'tab';

const INDENTS: Readonly<Record<JsonIndent, number | '\t'>> = { '2': 2, '4': 4, tab: '\t' };

interface ToolResult {
  readonly text: string;
  readonly error: string | null;
}

/** The spec the OpenAPI tool's Example button fills in. Its request has two examples, and the second breaks two rules. */
const OPENAPI_EXAMPLE_SPEC = `openapi: 3.0.3
info:
  title: Users API
  version: 1.0.0
paths:
  /users:
    post:
      summary: Create a user
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NewUser'
            examples:
              adult:
                summary: A valid new user
                value: { email: ada@example.com, age: 36, role: editor }
              underage:
                summary: Too young, bad email
                value: { email: ada.example.com, age: 16, role: editor }
      responses:
        '201':
          description: Created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/User'
              example: { id: 3f2b8c1e-5d4a-4b7e-9c10-2a6f8d9e0b11, email: ada@example.com, age: 36 }
        '400':
          description: Invalid request
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Problem'
components:
  schemas:
    NewUser:
      type: object
      required: [email, age]
      properties:
        email: { type: string, format: email }
        age: { type: integer, minimum: 18 }
        role: { type: string, enum: [admin, editor, viewer] }
    User:
      allOf:
        - $ref: '#/components/schemas/NewUser'
        - type: object
          required: [id]
          properties:
            id: { type: string, format: uuid }
    Problem:
      type: object
      required: [title]
      properties:
        title: { type: string }
        status: { type: integer }
`;
/** The schema the mock data tool's Example button fills in. */
const MOCK_EXAMPLE = JSON.stringify(
  {
    type: 'object',
    required: ['id', 'name', 'username', 'email', 'age'],
    properties: {
      id: { type: 'integer' },
      name: { type: 'string' },
      username: { type: 'string', minLength: 5, maxLength: 12, pattern: '^[a-z][a-z0-9_]+$' },
      email: { type: 'string', format: 'email' },
      age: { type: 'integer', minimum: 18, maximum: 65 },
      phone: { type: 'string', pattern: '^\\+1-\\d{3}-\\d{4}$' },
      role: { enum: ['admin', 'editor', 'viewer'] },
      active: { type: 'boolean' },
      tags: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 3, uniqueItems: true },
      createdAt: { type: 'string', format: 'date-time' },
      address: { type: 'object', required: ['city'], properties: { street: { type: 'string' }, city: { type: 'string' }, zip: { type: 'string', pattern: '^\\d{5}$' } } },
    },
  },
  null,
  2
);
/** How many upcoming runs the cron tool lists. */
const CRON_RUNS = 10;

const NO_RESULT: ToolResult = { text: '', error: null };
const PROVIDER_LABELS: Readonly<Record<Provider, string>> = { openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google' };
/** What the tokenizer made of the current text. Other models are worked out from `o200k`. */
interface TokenTally {
  readonly o200k: number;
  readonly minified: number | null;
  readonly chars: number;
}
interface TokenRow {
  readonly model: ModelPrice;
  readonly count: TokenCount;
  readonly cost: Cost;
  readonly overContext: boolean;
}
interface TokenGroup {
  readonly provider: Provider;
  readonly label: string;
  readonly rows: readonly TokenRow[];
}
const TOKEN_LIMIT = 1e9;
const TOKEN_DELAY_MS = 150;

interface CompareState {
  readonly comparison: JsonComparison | null;
  readonly error: string | null;
}

const NO_COMPARE: CompareState = { comparison: null, error: null };
/** Match rows listed under the highlighted text. The rest are counted but not drawn. */
const REGEX_LIST_LIMIT = 100;
const REGEX_FLAGS = ['g', 'i', 'm', 's', 'u'] as const;
/** Unchanged rows kept on each side of a change when only differences are shown. */
const CONTEXT_ROWS = 2;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-text-tools',
  host: { class: 'page' },
  templateUrl: './text-tools.component.html',
  styleUrls: ['./text-tools.component.scss', './text-tools-compare.component.scss', './text-tools-regex.component.scss', './text-tools-more.component.scss', './text-tools-tokens.component.scss', './text-tools-regex-groups.component.scss'],
  imports: [
    CronBuilderComponent,
    RegexDebuggerComponent,
    DetectHintComponent,
    PageHeaderComponent,
    FormsModule,
    TranslatePipe,
    TuiButton,
    TuiChevron,
    TuiDataList,
    TuiDropdown,
    TuiOption,
    TuiComboBox,
    TuiDataListWrapper,
    TuiSelect,
    TuiFilterByInputPipe,
    TuiInput,
    TuiTextfield,
  ]
})
export class TextToolsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly util = inject(UtilService);
  private readonly translate = inject(TranslateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly params = toSignal(this.route.paramMap.pipe(map(params => params.get('tool') ?? '')), { initialValue: '' });
  private readonly routeData = toSignal(this.route.data, { initialValue: {} as Data });
  /** `json`, `ai` or `text`. Decides the eyebrow and the tool list. */
  protected readonly base = computed<'json' | 'ai' | 'text'>(() => {
    const base = this.routeData()['base'];
    return base === 'json' || base === 'ai' ? base : 'text';
  });
  protected readonly tools = computed<readonly TextToolId[]>(() =>
    (this.routeData()['tools'] as readonly TextToolId[] | undefined) ?? TEXT_TOOLS
  );
  /** Unknown tool names fall back to the first tool of the tab. */
  protected readonly tool = computed<TextToolId>(() => {
    const id = this.params();
    const tools = this.tools();
    return (tools as readonly string[]).includes(id) ? (id as TextToolId) : tools[0];
  });

  protected readonly input = signal('');
  /** A suggestion shown after pasting text that fits another tool better. */
  protected readonly hint = signal<PasteHint | null>(null);
  private readonly pasteHints = inject(PasteHintService);
  /** Whether the "Send to" menu is open. */
  protected readonly sendOpen = signal(false);
  /** What the output looks like, worked out each time the menu opens. */
  private readonly outputDetections = signal<readonly Detection[]>([]);
  private detectRun = 0;
  protected readonly sendView = computed(() => sendTargets(this.outputDetections(), this.path()));
  /** The page of the tool on screen, such as `/text/jwt`. */
  private readonly path = computed(() => `/${this.base()}/${this.tool()}`);
  /** Right-hand document for JSON compare. */
  protected readonly right = signal('');
  protected readonly separatorOptions = signal<SeparatorOptions>(DEFAULT_SEPARATOR);
  protected readonly lineOptions = signal<LineOptions>(DEFAULT_LINES);
  protected readonly direction = signal<Direction>('encode');
  protected readonly jsonMode = signal<JsonMode>('format');
  protected readonly jsonIndent = signal<JsonIndent>('2');
  protected readonly indents: readonly JsonIndent[] = ['2', '4', 'tab'];
  protected readonly isJson = computed(() => this.base() === 'json');
  protected readonly eyebrowKey = computed(() => ({ json: 'TEXT.JSON_PAGE.EYEBROW', ai: 'TEXT.AI_PAGE.EYEBROW', text: 'TEXT.EYEBROW' })[this.base()]);
  protected readonly uuidCount = signal(5);
  protected readonly mockCount = signal(10);
  protected readonly mockSeed = signal(1);
  protected readonly mockMax = MOCK_MAX_COUNT;
  /** The spec in the input, read once per edit. The body and the choices below do not read it again. */
  protected readonly openapiSpec = computed<{ readonly spec: OpenApiSpec | null; readonly error: string | null }>(() => {
    const text = this.input();
    if (this.tool() !== 'openapi' || !text.trim()) {
      return { spec: null, error: null };
    }
    try {
      return { spec: readSpec(text), error: null };
    } catch (error) {
      return { spec: null, error: error instanceof Error ? error.message : this.translate.instant('TEXT.ERROR.OPENAPI') };
    }
  });
  protected readonly openapiOperations = computed<readonly OpenApiOperation[]>(() => this.openapiSpec().spec?.operations ?? []);
  protected readonly openapiOperationKeys = computed(() => this.openapiOperations().map(operation => operation.key));
  /** The chosen operation. It stays while the spec is edited, and falls back to the first one with a body. */
  protected readonly openapiOperation = linkedSignal<readonly OpenApiOperation[], string>({
    source: this.openapiOperations,
    computation: (operations, previous) =>
      previous && operations.some(operation => operation.key === previous.value) ? previous.value : (operations.find(operation => operation.targets.length) ?? operations[0])?.key ?? '',
  });
  protected readonly openapiTargets = computed<readonly OpenApiTarget[]>(() => this.openapiOperations().find(operation => operation.key === this.openapiOperation())?.targets ?? []);
  protected readonly openapiTarget = linkedSignal<readonly OpenApiTarget[], string>({
    source: this.openapiTargets,
    computation: (targets, previous) => (previous && targets.some(target => target.id === previous.value) ? previous.value : (targets[0]?.id ?? '')),
  });
  /** The sample bodies the spec has for the chosen request or response. */
  protected readonly openapiExamples = computed<readonly OpenApiExample[]>(() => this.openapiTargets().find(target => target.id === this.openapiTarget())?.examples ?? []);
  protected readonly openapiExampleLabels = computed(() => this.openapiExamples().map(example => (example.summary ? `${example.name}: ${example.summary}` : example.name)));
  /** The sample last put in the body box. A new one replaces the body only while the body is still that text. */
  private openapiFilled = '';
  private readonly openapiExampleIndex = signal(0);
  protected readonly openapiExampleLabel = computed(() => this.openapiExampleLabels()[this.openapiExampleIndex()] ?? null);
  protected readonly openapiResult = signal<OpenApiResult | null>(null);
  private openapiRun = 0;
  protected readonly uuidVersion = signal<UuidVersion>('v4');
  protected readonly uuidVersions: readonly UuidVersion[] = ['v4', 'v7', 'v8'];
  protected readonly yamlDirection = signal<YamlDirection>('toYaml');
  protected readonly codeLanguage = signal<CodeLanguage>('typescript');
  protected readonly codeLanguages = CODE_LANGUAGES;
  protected readonly codeLanguageOption = computed(() => CODE_LANGUAGES.find(option => option.id === this.codeLanguage()) ?? null);
  protected readonly languageLabel = (option: CodeLanguageOption): string => option.label;
  protected readonly codeRoot = signal('Root');
  protected readonly cronZone = signal<CronZone>('utc');
  protected readonly cronFormat = signal<CronFormat>('unix');
  /** Field order of a cron expression. The optional seconds field comes first in a 6-field unix expression. */
  protected readonly cronFields = computed<readonly { key: string; range: string }[]>(() =>
    this.cronFormat() === 'aws'
      ? [
          { key: 'MINUTE', range: '0-59' },
          { key: 'HOUR', range: '0-23' },
          { key: 'DAY_OF_MONTH', range: '1-31' },
          { key: 'MONTH', range: '1-12' },
          { key: 'DAY_OF_WEEK_AWS', range: '1-7' },
          { key: 'YEAR', range: '1970-2199' },
        ]
      : [
          { key: 'SECOND', range: '0-59' },
          { key: 'MINUTE', range: '0-59' },
          { key: 'HOUR', range: '0-23' },
          { key: 'DAY_OF_MONTH', range: '1-31' },
          { key: 'MONTH', range: '1-12' },
          { key: 'DAY_OF_WEEK', range: '0-7' },
        ]
  );
  protected readonly cronSymbols = computed<readonly string[]>(() => (this.cronFormat() === 'aws' ? ['*', ',', '-', '/', '?'] : ['*', ',', '-', '/']));
  protected readonly cronExamples = computed<readonly string[]>(() =>
    this.cronFormat() === 'aws'
      ? ['0/15 * * * ? *', '0 * * * ? *', '0 12 * * ? *', '0 18 ? * MON-FRI *', '0 8 1 * ? *']
      : ['*/5 * * * *', '0 * * * *', '0 0 * * *', '30 9 * * 1-5', '0 0 1 * *', '*/10 * * * * *']
  );
  private readonly uuidSeed = signal(0);
  private readonly hashOutput = signal('');
  /** Horizontal track holding the JSON panes. On wide screens the panes sit side by side. */
  private readonly paneTrack = viewChild<ElementRef<HTMLElement>>('paneTrack');
  protected readonly canScrollBack = signal(false);
  protected readonly canScrollForward = signal(false);

  protected readonly sqlOptions = signal<SqlOptions>(DEFAULT_SQL);
  protected readonly curlTarget = signal<CurlTarget>('fetch');
  protected readonly curlTargets = CURL_TARGETS;
  protected readonly numberBase = signal<NumberBase>('auto');
  protected readonly numberBases: readonly { readonly id: NumberBase; readonly labelKey: string }[] = [
    { id: 'auto', labelKey: 'TEXT.NUMBERS.AUTO' },
    { id: 2, labelKey: 'TEXT.NUMBERS.BIN' },
    { id: 8, labelKey: 'TEXT.NUMBERS.OCT' },
    { id: 10, labelKey: 'TEXT.NUMBERS.DEC' },
    { id: 16, labelKey: 'TEXT.NUMBERS.HEX' },
  ];
  protected readonly digestAlgorithms = DIGEST_ALGORITHMS;
  protected readonly digestAlgorithm = signal<DigestAlgorithm>('SHA-256');
  protected readonly digestFormat = signal<DigestFormat>('hex');
  protected readonly hmacKey = signal('');
  private hashRun = 0;
  protected readonly tokenOutput = signal(500);
  protected readonly tokenRequests = signal(1);
  protected readonly tokenTally = signal<TokenTally | null>(null);
  protected readonly tokenFailed = signal(false);
  protected readonly tokenPriceDate = PRICE_LIST.updated;
  private tokenCounter: Promise<CountTokens> | null = null;
  private tokenRun = 0;
  protected readonly tokenGroups = computed<readonly TokenGroup[]>(() => {
    const tally = this.tokenTally();
    if (tally === null) {
      return [];
    }
    const output = this.tokenOutput();
    const requests = this.tokenRequests();
    return PROVIDERS.map(provider => ({
      provider,
      label: PROVIDER_LABELS[provider],
      rows: PRICE_LIST.models
        .filter(model => model.provider === provider)
        .map(model => {
          const count = countFor(model, tally.o200k);
          return { model, count, cost: costOf(model, count.tokens, output, requests), overContext: count.tokens > model.context };
        }),
    }));
  });
  /** How many tokens minifying a JSON payload would save, or null when it is not JSON or saves nothing. */
  protected readonly tokenSaving = computed(() => {
    const tally = this.tokenTally();
    if (tally === null || tally.minified === null || tally.minified >= tally.o200k) {
      return null;
    }
    const saved = tally.o200k - tally.minified;
    return { tokens: this.formatCount(tally.minified), saved: this.formatCount(saved), percent: Math.round((saved / tally.o200k) * 100) };
  });
  /** The mode behind the chmod boxes, or null while the input is empty or not a mode. */
  protected readonly chmodMode = computed<Mode | null>(() => {
    if (this.tool() !== 'chmod' || !this.input().trim()) {
      return null;
    }
    try {
      return parseMode(this.input());
    } catch {
      return null;
    }
  });
  protected readonly chmodClasses: readonly { readonly id: ModeClass; readonly labelKey: string }[] = [
    { id: 'owner', labelKey: 'TEXT.CHMOD.OWNER' },
    { id: 'group', labelKey: 'TEXT.CHMOD.GROUP' },
    { id: 'other', labelKey: 'TEXT.CHMOD.OTHERS' },
  ];
  protected readonly chmodBits = [
    { id: 'r', labelKey: 'TEXT.CHMOD.READ' },
    { id: 'w', labelKey: 'TEXT.CHMOD.WRITE' },
    { id: 'x', labelKey: 'TEXT.CHMOD.EXECUTE' },
  ] as const;
  protected readonly chmodSpecials = [
    { id: 'setuid', labelKey: 'TEXT.CHMOD.SETUID' },
    { id: 'setgid', labelKey: 'TEXT.CHMOD.SETGID' },
    { id: 'sticky', labelKey: 'TEXT.CHMOD.STICKY' },
  ] as const;
  /** The answer for the current schema and data. Null before the first check. */
  protected readonly schemaResult = signal<SchemaResult | null>(null);
  private schemaRun = 0;
  protected readonly ignoreArrayOrder = signal(false);
  protected readonly onlyDifferences = signal(false);
  protected readonly inputsOpen = signal(true);

  protected readonly regexFlagOptions = REGEX_FLAGS;
  protected readonly regexPresets = REGEX_PRESETS;
  protected readonly groupClass = groupColorClass;
  /** The sample the last preset put in the text box. It is replaced by the next preset only while the text is still that sample. */
  private regexSample = '';
  protected readonly regexPattern = signal('');
  protected readonly regexFlags = signal('g');
  protected readonly regexReplacement = signal('');
  private readonly regexRunner = inject(RegexRunner);
  /** The worker's answer for the current pattern and text. Null while there is nothing to run. */
  private readonly regexResponse = signal<RegexResponse | null>(null);
  /** The text the current response was computed for. The highlight uses it, so it never lags behind the matches. */
  protected readonly regexSource = signal('');
  private regexRun = 0;
  private readonly regexRequest = computed(() =>
    this.tool() === 'regex' && this.regexPattern() !== ''
      ? {
          pattern: this.regexPattern(),
          flags: this.regexFlags(),
          text: this.input(),
          replacement: this.regexReplacement() === '' ? null : this.regexReplacement(),
        }
      : null
  );
  protected readonly regexMatches = computed(() => {
    const response = this.regexResponse();
    return response?.ok ? response.matches : [];
  });
  protected readonly regexShown = computed(() => this.regexMatches().slice(0, REGEX_LIST_LIMIT));
  protected readonly regexTruncated = computed(() => {
    const response = this.regexResponse();
    return response?.ok === true && response.truncated;
  });
  protected readonly regexReplaced = computed(() => {
    const response = this.regexResponse();
    return response?.ok ? response.replaced : null;
  });
  protected readonly regexSegments = computed<readonly GroupSegment[]>(() => groupSegments(this.regexSource(), this.regexMatches()));
  protected readonly regexError = computed(() => {
    const response = this.regexResponse();
    if (response === null || response.ok === true) {
      return null;
    }
    return response.kind === 'timeout' ? this.translate.instant('TEXT.REGEX.TIMEOUT') : response.message;
  });
  /** When a run was stopped for taking too long, the parts of the pattern the backtracking check blames. */
  protected readonly regexStuck = computed(() => {
    const response = this.regexResponse();
    return response !== null && response.ok === false && response.kind === 'timeout' ? (analyzeRegex(this.regexPattern(), this.regexFlags())?.findings ?? []) : null;
  });
  /** True once the pattern has run, so "no matches" is not shown before the first answer. */
  protected readonly regexReady = computed(() => this.regexResponse() !== null);

  private readonly compareState = computed<CompareState>(() => {
    if (this.tool() !== 'compare') {
      return NO_COMPARE;
    }
    const left = this.input();
    const right = this.right();
    if (!left.trim() && !right.trim()) {
      return NO_COMPARE;
    }
    let leftValue: unknown;
    let rightValue: unknown;
    try {
      leftValue = JSON.parse(left);
    } catch (error) {
      return { comparison: null, error: this.sideError('TEXT.COMPARE.LEFT', error) };
    }
    try {
      rightValue = JSON.parse(right);
    } catch (error) {
      return { comparison: null, error: this.sideError('TEXT.COMPARE.RIGHT', error) };
    }
    return { comparison: compareJson(leftValue, rightValue, { ignoreArrayOrder: this.ignoreArrayOrder() }), error: null };
  });
  protected readonly comparison = computed(() => this.compareState().comparison);
  /** Rows to draw: all of them, or only the changes with a little context and a fold for each hidden run. */
  protected readonly compareItems = computed<readonly DiffItem[]>(() => {
    const comparison = this.comparison();
    if (!comparison) {
      return [];
    }
    return this.onlyDifferences() ? foldRows(comparison.rows, CONTEXT_ROWS) : comparison.rows;
  });
  /** The change run the Previous and Next buttons are on, counted from 1. 0 before the first jump. */
  protected readonly currentBlock = linkedSignal<JsonComparison | null, number>({ source: this.comparison, computation: () => 0 });

  protected readonly result = computed<ToolResult>(() => {
    const text = this.input();
    switch (this.tool()) {
      case 'separator':
        return text.trim() ? { text: separate(text, this.separatorOptions()), error: null } : NO_RESULT;
      case 'base64':
        return this.base64(text);
      case 'url':
        return this.url(text);
      case 'format':
        return this.json(text);
      case 'compare':
        return this.compareResult();
      case 'regex':
        return { text: this.regexReplaced() ?? this.regexMatches().map(match => match.text).join('\n'), error: this.regexError() };
      case 'code':
        return this.code(text);
      case 'yaml':
        return this.yaml(text);
      case 'jwt':
        return this.jwt(text);
      case 'time':
        return this.time(text);
      case 'cron':
        return this.cron(text);
      case 'lines':
        return text ? { text: transformLines(text, this.lineOptions()), error: null } : NO_RESULT;
      case 'uuid':
        // The seed is read so that Regenerate reruns this computed.
        this.uuidSeed();
        return { text: uuids(this.uuidCount(), this.uuidVersion()), error: null };
      case 'hash':
        return { text: this.hashOutput(), error: null };
      case 'sql':
        return text.trim() ? { text: formatSql(text, this.sqlOptions()), error: null } : NO_RESULT;
      case 'curl':
        return this.attempt(text, () => curlToCode(text, this.curlTarget()), 'TEXT.ERROR.CURL');
      case 'urlparts':
        return this.attempt(text, () => formatUrlParts(parseUrl(text)), 'TEXT.ERROR.URLPARTS');
      case 'numbers':
        return this.attempt(text, () => formatNumberInfo(describeNumber(parseNumber(text, this.numberBase()))), 'TEXT.ERROR.NUMBER');
      case 'chmod':
        return this.attempt(text, () => describeMode(parseMode(text)), 'TEXT.ERROR.CHMOD');
      case 'schema':
        return this.schemaReport();
      case 'openapi':
        return this.openapiReport();
      case 'tokens':
        return this.tokenReport();
      case 'mock':
        return this.attempt(text, () => mockData(text, { count: this.mockCount(), seed: this.mockSeed() }), 'TEXT.ERROR.MOCK');
    }
  });

  constructor() {
    // Text sent here from a suggestion, the palette or a paste prompt lands in the input, in decode mode when asked.
    receiveInput(this.path, incoming => {
      this.input.set(incoming.text);
      if (incoming.direction) {
        this.direction.set(incoming.direction);
      }
    });
    // Each time the menu opens, look at the output to put the tools it fits first. An older answer never replaces a newer one.
    effect(() => {
      if (!this.sendOpen()) {
        return;
      }
      const run = ++this.detectRun;
      const text = untracked(() => {
        this.outputDetections.set([]);
        return this.result().text;
      });
      void this.pasteHints.loadDetector().then(({ detectInput }) => {
        if (run === this.detectRun) {
          this.outputDetections.set(detectInput(text));
        }
      });
    });
    // A suggestion belongs to the tool it was shown in.
    effect(() => {
      this.path();
      untracked(() => this.hint.set(null));
    });
    // Hashing is asynchronous, so it runs in an effect and writes its result into a signal. A newer run wins.
    effect(() => {
      const text = this.input();
      const algorithm = this.digestAlgorithm();
      const format = this.digestFormat();
      const key = this.hmacKey();
      if (this.tool() !== 'hash') {
        return;
      }
      const run = ++this.hashRun;
      void digest(text, algorithm, format, key).then(
        hash => run === this.hashRun && this.hashOutput.set(text ? hash : ''),
        () => run === this.hashRun && this.hashOutput.set('')
      );
    });

    // Counting loads the tokenizer vocabulary on first use, and a large payload takes a moment, so it waits for typing to pause.
    effect(onCleanup => {
      const text = this.input();
      if (this.tool() !== 'tokens') {
        return;
      }
      if (!text) {
        this.tokenRun++;
        this.tokenTally.set(null);
        this.tokenFailed.set(false);
        return;
      }
      const timer = setTimeout(() => void this.countTokens(text), TOKEN_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
    // Checking data against a schema loads a large library on first use, so it is asynchronous too.
    effect(() => {
      const schema = this.input();
      const data = this.right();
      if (this.tool() !== 'schema') {
        return;
      }
      const run = ++this.schemaRun;
      if (!schema.trim() && !data.trim()) {
        this.schemaResult.set(null);
        return;
      }
      void validateAgainstSchema(schema, data).then(result => run === this.schemaRun && this.schemaResult.set(result));
    });

    // A spec with sample bodies puts the first one in the body box, unless the user has typed their own.
    effect(() => {
      const examples = this.openapiExamples();
      if (this.tool() !== 'openapi') {
        return;
      }
      untracked(() => {
        const body = this.right();
        if (body.trim() && body !== this.openapiFilled) {
          return;
        }
        const first = examples.length ? this.exampleText(examples[0]) : '';
        this.openapiFilled = first;
        this.openapiExampleIndex.set(0);
        if (body !== first) {
          this.right.set(first);
        }
      });
    });
    // Like the schema check, checking a body loads the validator on first use, so it runs in an effect.
    effect(() => {
      const { spec } = this.openapiSpec();
      const operation = this.openapiOperation();
      const target = this.openapiTarget();
      const body = this.right();
      if (this.tool() !== 'openapi') {
        return;
      }
      const run = ++this.openapiRun;
      if (!spec || !body.trim()) {
        this.openapiResult.set(null);
        return;
      }
      void checkBody(spec, operation, target, body).then(result => run === this.openapiRun && this.openapiResult.set(result));
    });
    // The pattern runs in a worker so a runaway pattern can be stopped. A newer run replaces an older one.
    effect(() => {
      const request = this.regexRequest();
      const run = ++this.regexRun;
      if (!request) {
        this.regexResponse.set(null);
        return;
      }
      void this.regexRunner.run(request).then(response => {
        if (response && run === this.regexRun) {
          this.regexSource.set(request.text);
          this.regexResponse.set(response);
        }
      });
    });

    // Switching tools changes how many panes the track holds, so the arrow state is refreshed after each render.
    afterRenderEffect(() => {
      this.tool();
      this.base();
      this.input();
      this.updatePaneScroll();
    });
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updatePaneScroll();
  }

  updatePaneScroll(): void {
    const track = this.paneTrack()?.nativeElement;
    if (!track) {
      return;
    }
    const maxScroll = track.scrollWidth - track.clientWidth;
    this.canScrollBack.set(track.scrollLeft > 1);
    this.canScrollForward.set(track.scrollLeft < maxScroll - 1);
  }

  /** Moves the pane track one pane left or right. Scroll snap then settles on the pane edge. */
  scrollPanes(direction: 1 | -1): void {
    const track = this.paneTrack()?.nativeElement;
    if (!track) {
      return;
    }
    const pane = track.firstElementChild?.getBoundingClientRect().width ?? track.clientWidth;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: direction * (pane + gap), behavior: 'smooth' });
  }

  patchSeparator<K extends keyof SeparatorOptions>(key: K, value: SeparatorOptions[K]): void {
    this.separatorOptions.update(options => ({ ...options, [key]: value }));
  }

  patchLines<K extends keyof LineOptions>(key: K, value: LineOptions[K]): void {
    this.lineOptions.update(options => ({ ...options, [key]: value }));
  }

  /** The combo box also hands back the text being typed. Only a name that is in the spec changes the operation. */
  pickOperation(value: string | null): void {
    if (value !== null && this.openapiOperationKeys().includes(value)) {
      this.openapiOperation.set(value);
    }
  }
  useOpenapiExample(): void {
    this.input.set(OPENAPI_EXAMPLE_SPEC);
    this.right.set('');
  }
  /** Puts one of the spec's sample bodies in the body box. Called from the picker and the single-sample button. */
  pickOpenapiExample(label: string | null): void {
    const found = this.openapiExampleLabels().indexOf(label ?? '');
    const index = found === -1 ? 0 : found;
    const example = this.openapiExamples()[index];
    if (!example) {
      return;
    }
    const text = this.exampleText(example);
    this.openapiFilled = text;
    this.openapiExampleIndex.set(index);
    this.right.set(text);
  }
  private exampleText(example: OpenApiExample): string {
    return JSON.stringify(example.value, null, 2) ?? '';
  }
  /** Picks a new seed, which gives a new set of records for the same schema. */
  shuffleMock(): void {
    this.mockSeed.set(Math.floor(Math.random() * 1_000_000) + 1);
  }
  useMockExample(): void {
    this.input.set(MOCK_EXAMPLE);
  }
  regenerateUuids(): void {
    this.uuidSeed.update(seed => seed + 1);
  }

  patchSql<K extends keyof SqlOptions>(key: K, value: SqlOptions[K]): void {
    this.sqlOptions.update(options => ({ ...options, [key]: value }));
  }

  /** Flips one permission box and writes the new mode into the input as octal. */
  toggleChmod(who: ModeClass, bit: 'r' | 'w' | 'x'): void {
    const mode = structuredClone(this.chmodMode() ?? modeFromNumber(0));
    mode[who][bit] = !mode[who][bit];
    this.input.set(formatOctal(mode));
  }

  toggleChmodSpecial(bit: 'setuid' | 'setgid' | 'sticky'): void {
    const mode = structuredClone(this.chmodMode() ?? modeFromNumber(0));
    mode[bit] = !mode[bit];
    this.input.set(formatOctal(mode));
  }

  toggleRegexFlag(flag: string): void {
    this.regexFlags.update(flags => REGEX_FLAGS.filter(option => (option === flag ? !flags.includes(option) : flags.includes(option))).join(''));
  }

  useRegexExample(preset: RegexPreset): void {
    this.regexPattern.set(preset.pattern);
    this.regexFlags.set(preset.flags);
    if (!this.input().trim() || this.input() === this.regexSample) {
      this.input.set(preset.sample);
      this.regexSample = preset.sample;
    }
  }

  copyRegexReplaced(): void {
    const text = this.regexReplaced();
    if (text !== null) {
      this.util.copyMessage(text);
    }
  }

  /** The combo box also hands back the text being typed. Only a chosen option changes the language. */
  pickLanguage(value: CodeLanguageOption | string | null): void {
    if (value !== null && typeof value === 'object') {
      this.codeLanguage.set(value.id);
    }
  }

  swapSides(): void {
    const left = this.input();
    this.input.set(this.right());
    this.right.set(left);
  }

  /** Rewrites each side as two-space JSON. A side that does not parse is left as typed. */
  formatBoth(): void {
    const pretty = (text: string): string => {
      try {
        return JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        return text;
      }
    };
    this.input.update(pretty);
    this.right.update(pretty);
  }

  /** Moves to the next or previous run of changes and scrolls it into view. */
  jumpToChange(step: 1 | -1): void {
    const total = this.comparison()?.blocks ?? 0;
    if (!total) {
      return;
    }
    const current = this.currentBlock();
    const next = current === 0 ? (step === 1 ? 1 : total) : ((current - 1 + step + total) % total) + 1;
    this.currentBlock.set(next);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.host.nativeElement.querySelector(`[data-block="${next}"]`)?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }

  /** Splits a line around its changed value so the value can be drawn highlighted. */
  protected parts(line: DiffCell): { before: string; marked: string; after: string } {
    return line.markStart < 0
      ? { before: line.text, marked: '', after: '' }
      : { before: line.text.slice(0, line.markStart), marked: line.text.slice(line.markStart, line.markEnd), after: line.text.slice(line.markEnd) };
  }

  copy(): void {
    const text = this.result().text;
    if (text) {
      this.util.copyMessage(text);
    }
  }

  /** Moves the output into the input, so tools can be chained. */
  /** Looks at pasted text and suggests the tool that fits it, when it is not this one. */
  onPaste(event: ClipboardEvent): void {
    const path = this.path();
    void this.pasteHints.hintFor(event.clipboardData?.getData('text/plain') ?? '', path).then(hint => {
      if (this.path() === path) {
        this.hint.set(hint);
      }
    });
  }

  openHint(detection: Detection): void {
    const hint = this.hint();
    if (hint) {
      this.hint.set(null);
      this.pasteHints.open(detection, hint.text);
    }
  }

  /** Opens the chosen tool with this tool's output in it. */
  sendTo(target: SendTarget): void {
    this.sendOpen.set(false);
    this.pasteHints.open(target, this.result().text);
  }

  useOutput(): void {
    this.input.set(this.result().text);
  }

  clear(): void {
    this.input.set('');
    this.right.set('');
    this.regexPattern.set('');
    this.regexReplacement.set('');
  }

  useNow(): void {
    this.input.set(String(Date.now()));
  }

  openTool(id: TextToolId): void {
    void this.router.navigate(['/', this.base(), id]);
  }

  private base64(text: string): ToolResult {
    if (!text) {
      return NO_RESULT;
    }
    if (this.direction() === 'encode') {
      return { text: base64Encode(text), error: null };
    }
    try {
      return { text: base64Decode(text), error: null };
    } catch {
      return { text: '', error: this.translate.instant('TEXT.ERROR.BASE64') };
    }
  }

  private url(text: string): ToolResult {
    if (!text) {
      return NO_RESULT;
    }
    if (this.direction() === 'encode') {
      return { text: urlEncode(text), error: null };
    }
    try {
      return { text: urlDecode(text), error: null };
    } catch {
      return { text: '', error: this.translate.instant('TEXT.ERROR.URL') };
    }
  }

  private json(text: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    try {
      return { text: this.jsonMode() === 'format' ? formatJson(text, INDENTS[this.jsonIndent()]) : minifyJson(text), error: null };
    } catch (error) {
      return { text: '', error: error instanceof Error ? error.message : this.translate.instant('TEXT.ERROR.JSON') };
    }
  }

  private yaml(text: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    try {
      return {
        text: this.yamlDirection() === 'toYaml' ? jsonToYaml(text) : yamlToJson(text, INDENTS[this.jsonIndent()]),
        error: null,
      };
    } catch (error) {
      return { text: '', error: firstLine(error, this.translate.instant('TEXT.ERROR.YAML')) };
    }
  }

  private code(text: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    try {
      return { text: jsonToCode(text, this.codeLanguage(), this.codeRoot()), error: null };
    } catch (error) {
      return { text: '', error: error instanceof Error ? error.message : this.translate.instant('TEXT.ERROR.JSON') };
    }
  }

  /** The text report behind the Copy button: one line per difference, by path. */
  private compareResult(): ToolResult {
    const { comparison, error } = this.compareState();
    if (error) {
      return { text: '', error };
    }
    if (!comparison) {
      return NO_RESULT;
    }
    return { text: comparison.entries.length ? formatReport(comparison.entries) : this.translate.instant('TEXT.COMPARE.SAME'), error: null };
  }

  private sideError(labelKey: string, error: unknown): string {
    const message = error instanceof Error ? error.message : this.translate.instant('TEXT.ERROR.JSON');
    return `${this.translate.instant(labelKey)}: ${message}`;
  }

  private jwt(text: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    try {
      const decoded = decodeJwt(text);
      const times = decoded.times.map(time => {
        if (time.claim !== 'exp') {
          return `${time.claim}: ${time.iso}`;
        }
        const state = this.translate.instant(time.expired ? 'TEXT.JWT.EXPIRED' : 'TEXT.JWT.NOT_EXPIRED');
        return `${time.claim}: ${time.iso} (${state})`;
      });
      const body = JSON.stringify({ header: decoded.header, payload: decoded.payload }, null, 2);
      return { text: [body, ...times].join('\n\n'), error: null };
    } catch {
      return { text: '', error: this.translate.instant('TEXT.ERROR.JWT') };
    }
  }

  /** Runs a conversion for a tool that has one input and one text result. Empty input gives no result. */
  private attempt(text: string, convert: () => string, fallbackKey: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    try {
      return { text: convert(), error: null };
    } catch (error) {
      return { text: '', error: error instanceof Error && error.message ? error.message : this.translate.instant(fallbackKey) };
    }
  }

  /** The schema check as text, for the Copy button. */
  private schemaReport(): ToolResult {
    const result = this.schemaResult();
    if (result === null) {
      return NO_RESULT;
    }
    if (result.kind === 'valid') {
      return { text: this.translate.instant('TEXT.SCHEMA.VALID'), error: null };
    }
    if (result.kind === 'error') {
      return { text: '', error: `${this.translate.instant(result.side === 'schema' ? 'TEXT.SCHEMA.SCHEMA' : 'TEXT.SCHEMA.DATA')}: ${result.message}` };
    }
    return { text: result.issues.map(issue => `${issue.path} ${issue.message}`).join('\n'), error: null };
  }

  protected formatCount(value: number): string {
    return value.toLocaleString('en-US');
  }
  protected formatCost(value: number): string {
    return formatUsd(value);
  }
  protected setTokenOutput(value: number | null): void {
    this.tokenOutput.set(Math.min(TOKEN_LIMIT, Math.max(0, Math.floor(Number(value) || 0))));
  }
  protected setTokenRequests(value: number | null): void {
    this.tokenRequests.set(Math.min(TOKEN_LIMIT, Math.max(1, Math.floor(Number(value) || 1))));
  }
  private async countTokens(text: string): Promise<void> {
    const run = ++this.tokenRun;
    try {
      this.tokenCounter ??= loadCounter();
      const count = await this.tokenCounter;
      const minified = minifyIfJson(text);
      const tally: TokenTally = { o200k: count(text), minified: minified === null ? null : count(minified), chars: text.length };
      if (run === this.tokenRun) {
        this.tokenTally.set(tally);
        this.tokenFailed.set(false);
      }
    } catch {
      // A failed download is not kept, so the next edit tries again.
      this.tokenCounter = null;
      if (run === this.tokenRun) {
        this.tokenTally.set(null);
        this.tokenFailed.set(true);
      }
    }
  }
  /** The table as Markdown, for the Copy button. */
  private tokenReport(): ToolResult {
    const groups = this.tokenGroups();
    if (groups.length === 0) {
      return NO_RESULT;
    }
    const lines = ['| Model | Input tokens | Input | Output | Total |', '| --- | ---: | ---: | ---: | ---: |'];
    for (const row of groups.flatMap(group => group.rows)) {
      const tokens = `${row.count.exact ? '' : '~'}${this.formatCount(row.count.tokens)}`;
      lines.push(`| ${row.model.label} | ${tokens} | ${formatUsd(row.cost.input)} | ${formatUsd(row.cost.output)} | ${formatUsd(row.cost.total)} |`);
    }
    lines.push('', `USD at list prices checked ${PRICE_LIST.updated}. ${this.formatCount(this.tokenOutput())} output tokens, ${this.formatCount(this.tokenRequests())} request(s). ~ marks an estimate.`);
    return { text: lines.join('\n'), error: null };
  }
  /** The body check as text, for the Copy button. */
  private openapiReport(): ToolResult {
    const specError = this.openapiSpec().error;
    const result = this.openapiResult();
    if (specError) {
      return { text: '', error: specError };
    }
    if (result === null) {
      return NO_RESULT;
    }
    if (result.kind === 'valid') {
      return { text: this.translate.instant('TEXT.OPENAPI.VALID', { type: result.mediaType }), error: null };
    }
    if (result.kind === 'error') {
      return { text: '', error: `${this.translate.instant(result.side === 'spec' ? 'TEXT.OPENAPI.SPEC' : 'TEXT.OPENAPI.BODY')}: ${result.message}` };
    }
    return { text: result.issues.map(issue => `${issue.path} ${issue.message}`).join('\n'), error: null };
  }

  private cron(text: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    try {
      const schedule = parseCron(text, this.cronFormat());
      const zone = this.cronZone();
      const upcoming = nextRuns(schedule, new Date(), CRON_RUNS, zone);
      const heading = this.translate.instant(upcoming.length ? (zone === 'utc' ? 'TEXT.CRON.NEXT_UTC' : 'TEXT.CRON.NEXT_LOCAL') : 'TEXT.CRON.NEVER');
      const lines = upcoming.map(date => formatRun(date, zone, schedule.hasSeconds));
      return { text: [describeCron(schedule), '', heading, ...lines].join('\n'), error: null };
    } catch (error) {
      return { text: '', error: error instanceof Error ? error.message : this.translate.instant('TEXT.ERROR.CRON') };
    }
  }

  private time(text: string): ToolResult {
    if (!text.trim()) {
      return NO_RESULT;
    }
    const milliseconds = parseTime(text);
    if (milliseconds === null) {
      return { text: '', error: this.translate.instant('TEXT.ERROR.TIME') };
    }
    const info = describeTime(milliseconds);
    return {
      text: [
        `ISO: ${info.iso}`,
        `UTC: ${info.utc}`,
        `Local: ${info.local}`,
        `Seconds: ${info.seconds}`,
        `Milliseconds: ${info.milliseconds}`,
      ].join('\n'),
      error: null,
    };
  }
}
