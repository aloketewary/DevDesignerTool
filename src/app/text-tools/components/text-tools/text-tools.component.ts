import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Data, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiInput, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { UtilService } from '../../../shared/services/util.service';
import { decodeJwt, describeTime, formatDiff, jsonDiff, parseTime } from '../../utils/dev-tools';
import { diffLines, DiffLine, LineDiff } from '../../utils/line-diff';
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
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

export const TEXT_TOOLS = ['separator', 'base64', 'url', 'lines', 'uuid', 'hash', 'jwt', 'time'] as const;
export const JSON_TOOLS = ['format', 'compare'] as const;
export type TextToolId = (typeof TEXT_TOOLS)[number] | (typeof JSON_TOOLS)[number];
type Direction = 'encode' | 'decode';
type JsonMode = 'format' | 'minify';
type JsonIndent = '2' | '4' | 'tab';

const INDENTS: Readonly<Record<JsonIndent, number | '\t'>> = { '2': 2, '4': 4, tab: '\t' };

interface ToolResult {
  readonly text: string;
  readonly error: string | null;
}

const NO_RESULT: ToolResult = { text: '', error: null };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-text-tools',
  host: { class: 'page' },
  templateUrl: './text-tools.component.html',
  styleUrls: ['./text-tools.component.scss'],
  imports: [PageHeaderComponent, FormsModule, RouterLink, RouterLinkActive, TranslatePipe, TuiButton, TuiInput, TuiTextfield, TuiTitle]
})
export class TextToolsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly util = inject(UtilService);
  private readonly translate = inject(TranslateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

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
  protected readonly jsonIndent = signal<JsonIndent>('2');
  protected readonly indents: readonly JsonIndent[] = ['2', '4', 'tab'];
  protected readonly isJson = computed(() => this.base() === 'json');
  protected readonly uuidCount = signal(5);
  protected readonly uuidVersion = signal<UuidVersion>('v4');
  protected readonly uuidVersions: readonly UuidVersion[] = ['v4', 'v7', 'v8'];
  private readonly uuidSeed = signal(0);
  private readonly hashOutput = signal('');
  /** Horizontal track holding the JSON panes. On wide screens the panes sit side by side. */
  private readonly paneTrack = viewChild<ElementRef<HTMLElement>>('paneTrack');
  protected readonly canScrollBack = signal(false);
  protected readonly canScrollForward = signal(false);

  /** Line diff of the two compare documents. Null when the tool is not compare or the input is too large. */
  protected readonly diff = computed<LineDiff | null>(() =>
    this.tool() === 'compare' ? diffLines(this.input(), this.right()) : null
  );
  protected readonly leftLines = computed<readonly DiffLine[]>(() => this.diff()?.left ?? []);
  protected readonly rightLines = computed<readonly DiffLine[]>(() => this.diff()?.right ?? []);
  /** True when there is text to highlight. Empty panes keep the plain textarea. */
  protected readonly showDiff = computed(() => {
    const diff = this.diff();
    return diff !== null && (diff.left.length > 0 || diff.right.length > 0);
  });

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

    // Switching tools changes how many panes the track holds, so the arrow state is refreshed after each render.
    // Typing can add or remove a scrollbar, which changes the width the highlight layer must match.
    afterRenderEffect(() => {
      this.tool();
      this.base();
      this.input();
      this.right();
      this.updatePaneScroll();
      this.syncDiffPanes();
    });
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updatePaneScroll();
    this.syncDiffPanes();
  }

  /** Moves the highlight layer with its textarea. Both are scrolled the same amount. */
  followScroll(layer: HTMLElement, event: Event): void {
    layer.scrollTop = (event.target as HTMLElement).scrollTop;
  }

  /**
   * The highlight layer must wrap text at the same width as its textarea. A visible textarea
   * scrollbar takes width away from the text, so the layer gets the same amount as end padding.
   */
  private syncDiffPanes(): void {
    const panes = this.host.nativeElement.querySelectorAll<HTMLElement>('.diff-field');
    for (const pane of panes) {
      const area = pane.querySelector('textarea');
      const layer = pane.querySelector<HTMLElement>('.diff-layer');
      if (!area || !layer) {
        continue;
      }
      const scrollbar = area.offsetWidth - area.clientWidth;
      layer.style.paddingInlineEnd = `calc(1rem + ${scrollbar}px)`;
      layer.scrollTop = area.scrollTop;
    }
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
      return { text: this.jsonMode() === 'format' ? formatJson(text, INDENTS[this.jsonIndent()]) : minifyJson(text), error: null };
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
