import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Data, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiInput, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { UtilService } from '../../../shared/services/util.service';
import { decodeJwt, describeTime, formatDiff, jsonDiff, parseTime } from '../../utils/dev-tools';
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
  sha256Hex,
  transformLines,
  urlDecode,
  urlEncode,
  UuidVersion,
  uuids,
} from '../../utils/text-tools';

export const TEXT_TOOLS = ['separator', 'base64', 'url', 'lines', 'uuid', 'hash', 'jwt', 'time'] as const;
export const JSON_TOOLS = ['format', 'compare'] as const;
export type TextToolId = (typeof TEXT_TOOLS)[number] | (typeof JSON_TOOLS)[number];
type Direction = 'encode' | 'decode';
type JsonMode = 'format' | 'minify';

interface ToolResult {
  readonly text: string;
  readonly error: string | null;
}

const NO_RESULT: ToolResult = { text: '', error: null };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-text-tools',
  templateUrl: './text-tools.component.html',
  styleUrls: ['./text-tools.component.scss'],
  imports: [FormsModule, RouterLink, RouterLinkActive, TranslatePipe, TuiButton, TuiInput, TuiTextfield, TuiTitle]
})
export class TextToolsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly util = inject(UtilService);
  private readonly translate = inject(TranslateService);

  private readonly params = toSignal(this.route.paramMap.pipe(map(params => params.get('tool') ?? '')), { initialValue: '' });
  private readonly routeData = toSignal(this.route.data, { initialValue: {} as Data });
  /** `json` or `text`. Decides the switcher links and the tool list. */
  protected readonly base = computed(() => (this.routeData()['base'] === 'json' ? 'json' : 'text'));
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
  /** Right-hand document for JSON compare. */
  protected readonly right = signal('');
  protected readonly separatorOptions = signal<SeparatorOptions>(DEFAULT_SEPARATOR);
  protected readonly lineOptions = signal<LineOptions>(DEFAULT_LINES);
  protected readonly direction = signal<Direction>('encode');
  protected readonly jsonMode = signal<JsonMode>('format');
  protected readonly uuidCount = signal(5);
  protected readonly uuidVersion = signal<UuidVersion>('v4');
  protected readonly uuidVersions: readonly UuidVersion[] = ['v4', 'v7', 'v8'];
  private readonly uuidSeed = signal(0);
  private readonly hashOutput = signal('');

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
        return this.compare(text, this.right());
      case 'jwt':
        return this.jwt(text);
      case 'time':
        return this.time(text);
      case 'lines':
        return text ? { text: transformLines(text, this.lineOptions()), error: null } : NO_RESULT;
      case 'uuid':
        // The seed is read so that Regenerate reruns this computed.
        this.uuidSeed();
        return { text: uuids(this.uuidCount(), this.uuidVersion()), error: null };
      case 'hash':
        return { text: this.hashOutput(), error: null };
    }
  });

  constructor() {
    // Hashing is asynchronous, so it runs in an effect and writes its result into a signal.
    effect(() => {
      const text = this.input();
      if (this.tool() !== 'hash') {
        return;
      }
      void sha256Hex(text).then(hash => this.hashOutput.set(text ? hash : ''));
    });
  }

  patchSeparator<K extends keyof SeparatorOptions>(key: K, value: SeparatorOptions[K]): void {
    this.separatorOptions.update(options => ({ ...options, [key]: value }));
  }

  patchLines<K extends keyof LineOptions>(key: K, value: LineOptions[K]): void {
    this.lineOptions.update(options => ({ ...options, [key]: value }));
  }

  regenerateUuids(): void {
    this.uuidSeed.update(seed => seed + 1);
  }

  copy(): void {
    const text = this.result().text;
    if (text) {
      this.util.copyMessage(text);
    }
  }

  /** Moves the output into the input, so tools can be chained. */
  useOutput(): void {
    this.input.set(this.result().text);
  }

  clear(): void {
    this.input.set('');
    this.right.set('');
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
      return { text: this.jsonMode() === 'format' ? formatJson(text) : minifyJson(text), error: null };
    } catch (error) {
      return { text: '', error: error instanceof Error ? error.message : this.translate.instant('TEXT.ERROR.JSON') };
    }
  }

  private compare(left: string, right: string): ToolResult {
    if (!left.trim() && !right.trim()) {
      return NO_RESULT;
    }
    let leftValue: unknown;
    let rightValue: unknown;
    try {
      leftValue = JSON.parse(left);
    } catch (error) {
      return { text: '', error: this.sideError('TEXT.COMPARE.LEFT', error) };
    }
    try {
      rightValue = JSON.parse(right);
    } catch (error) {
      return { text: '', error: this.sideError('TEXT.COMPARE.RIGHT', error) };
    }
    const diff = jsonDiff(leftValue, rightValue);
    return { text: diff.length ? formatDiff(diff) : this.translate.instant('TEXT.COMPARE.SAME'), error: null };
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
