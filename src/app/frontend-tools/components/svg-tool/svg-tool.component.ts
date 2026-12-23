import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton, TuiInput, TuiSlider, TuiTextfield } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { receiveInput } from '../../../shared/services/tool-input.service';
import { formatBytes } from '../../utils/data-uri';
import { DEFAULT_SVG_OPTIONS, optimizeSvg, SAMPLE_SVG, SvgOptions } from '../../utils/svg-optimize';
import { componentName, svgToBase64Uri, svgToCssBackground, svgToDataUri, svgToJsx } from '../../utils/svg-encode';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';

type Toggle = Exclude<keyof SvgOptions, 'precision'>;
type SvgFormat = 'svg' | 'uri' | 'base64' | 'css' | 'jsx' | 'tsx';

interface ToggleSpec {
  readonly key: Toggle;
  readonly label: string;
  readonly hint: string;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;

const FORMATS: readonly OutputFormat[] = [
  { id: 'svg', label: 'SVG' }, { id: 'uri', label: 'Data URI' }, { id: 'base64', label: 'Base64' },
  { id: 'css', label: 'CSS' }, { id: 'jsx', label: 'JSX' }, { id: 'tsx', label: 'TSX' },
];

const TOGGLES: readonly ToggleSpec[] = [
  { key: 'removeEditorData', label: 'Editor data', hint: 'Comments, metadata and the leftovers of Inkscape, Illustrator and Sketch' },
  { key: 'removeScripts', label: 'Scripts and events', hint: 'script elements, onclick-style attributes and javascript: links' },
  { key: 'removeEmpty', label: 'Empty elements', hint: 'Groups, defs and text with nothing in them, and paths with no data' },
  { key: 'removeDefaults', label: 'Default attributes', hint: 'Attributes that repeat a default, like opacity="1"' },
  { key: 'shortenColors', label: 'Short colors', hint: '#ffcc00 as #fc0, rgb() as hex' },
  { key: 'addViewBox', label: 'Add viewBox', hint: 'Lets the image scale, using width and height' },
  { key: 'removeSize', label: 'Remove width and height', hint: 'CSS then sets the size. Needs a viewBox' },
  { key: 'removeUnusedIds', label: 'Unused ids', hint: 'Ids that nothing in the file points at. Page CSS or scripts that use them would stop working' },
  { key: 'removeTitle', label: 'Title and description', hint: 'They give the image its name for screen readers' },
];

/** Cleans an SVG in the browser, shows it before and after, and writes it as a data URI, CSS background or React component. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-svg-tool',
  host: { class: 'page' },
  templateUrl: './svg-tool.component.html',
  styleUrls: ['./svg-tool.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, TuiInput, TuiSlider, TuiTextfield, CodeOutputComponent],
})
export class SvgToolComponent {
  protected readonly toggles = TOGGLES;
  protected readonly formats = FORMATS;

  protected readonly input = signal(SAMPLE_SVG);
  protected readonly options = signal<SvgOptions>(DEFAULT_SVG_OPTIONS);
  protected readonly format = signal<SvgFormat>('svg');
  protected readonly name = signal('Icon');
  protected readonly fileError = signal<string | null>(null);

  private readonly result = computed(() => optimizeSvg(this.input(), this.options()));
  protected readonly error = computed(() => {
    const result = this.result();
    return result.ok === false ? result.error : null;
  });
  protected readonly svg = computed(() => {
    const result = this.result();
    return result.ok === true ? result.svg : '';
  });
  protected readonly sizes = computed(() => {
    const result = this.result();
    return result.ok === true ? { before: result.before, after: result.after } : null;
  });
  protected readonly summary = computed(() => {
    const sizes = this.sizes();
    if (!sizes) {
      return '';
    }
    const saved = Math.round((1 - sizes.after / sizes.before) * 100);
    return saved > 0
      ? `${formatBytes(sizes.before)} to ${formatBytes(sizes.after)}, ${saved}% smaller.`
      : `${formatBytes(sizes.before)} to ${formatBytes(sizes.after)}. There was nothing more to remove.`;
  });
  protected readonly originalUri = computed(() => (this.error() ? '' : svgToBase64Uri(this.input())));
  protected readonly optimizedUri = computed(() => (this.svg() ? svgToBase64Uri(this.svg()) : ''));
  protected readonly isComponent = computed(() => this.format() === 'jsx' || this.format() === 'tsx');
  protected readonly output = computed(() => {
    const svg = this.svg();
    if (!svg) {
      return '';
    }
    switch (this.format()) {
      case 'uri': return svgToDataUri(svg);
      case 'base64': return svgToBase64Uri(svg);
      case 'css': return svgToCssBackground(svg);
      case 'jsx': return svgToJsx(svg, this.name(), false) ?? '';
      case 'tsx': return svgToJsx(svg, this.name(), true) ?? '';
      default: return svg;
    }
  });
  protected readonly componentLabel = computed(() => componentName(this.name()));

  constructor() {
    receiveInput(() => '/frontend/svg', incoming => {
      this.input.set(incoming.text);
    });
  }

  protected setToggle(key: Toggle): void {
    this.options.update(current => ({ ...current, [key]: !current[key] }));
  }

  protected setPrecision(event: Event): void {
    this.options.update(current => ({ ...current, precision: (event.target as HTMLInputElement).valueAsNumber }));
  }

  protected pickFormat(id: string): void {
    this.format.set(id as SvgFormat);
  }

  protected useSample(): void {
    this.input.set(SAMPLE_SVG);
    this.fileError.set(null);
  }

  protected clear(): void {
    this.input.set('');
    this.fileError.set(null);
  }

  protected async load(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) {
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.fileError.set(`That file is ${formatBytes(file.size)}. Files over ${formatBytes(MAX_FILE_BYTES)} are not read here.`);
      return;
    }
    this.fileError.set(null);
    this.input.set(await file.text());
  }
}
