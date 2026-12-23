import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TuiButton } from '@taiga-ui/core';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { base64Length, decodeImage, fileExtension, formatBytes, mimeOfFile } from '../../utils/data-uri';
import { ChoiceGroupComponent, ChoiceOption } from '../choice-group/choice-group.component';
import { CodeOutputComponent, OutputFormat } from '../code-output/code-output.component';

type Mode = 'encode' | 'decode';
type ImageFormat = 'uri' | 'base64' | 'css' | 'html';

interface LoadedImage {
  readonly name: string;
  readonly mime: string;
  readonly size: number;
  /** `data:<type>;base64,...` */
  readonly uri: string;
  readonly base64: string;
  readonly width: number;
  readonly height: number;
}

const MAX_BYTES = 10 * 1024 * 1024;
const WORTH_INLINING_BYTES = 10 * 1024;
const DISPLAY_LIMIT = 1500;

const MODES: readonly ChoiceOption[] = [{ id: 'encode', label: 'Image to Base64' }, { id: 'decode', label: 'Base64 to image' }];
const FORMATS: readonly OutputFormat[] = [
  { id: 'uri', label: 'Data URI' }, { id: 'base64', label: 'Base64' }, { id: 'css', label: 'CSS' }, { id: 'html', label: 'HTML' },
];

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function measure(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error('The browser could not read this as an image.'));
    image.src = uri;
  });
}

/** Turns an image file into a data URI, Base64, a CSS background or an img tag, and turns Base64 back into an image. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-image-base64',
  host: { class: 'page' },
  templateUrl: './image-base64.component.html',
  styleUrls: ['./image-base64.component.scss'],
  imports: [PageHeaderComponent, FormsModule, TuiButton, ChoiceGroupComponent, CodeOutputComponent],
})
export class ImageBase64Component {
  protected readonly modes = MODES;
  protected readonly formats = FORMATS;
  protected readonly limit = DISPLAY_LIMIT;
  protected readonly maxLabel = `${MAX_BYTES / 1024 / 1024} MB`;

  protected readonly mode = signal<Mode>('encode');
  protected readonly image = signal<LoadedImage | null>(null);
  protected readonly format = signal<ImageFormat>('uri');
  protected readonly error = signal<string | null>(null);
  protected readonly dragging = signal(false);
  protected readonly busy = signal(false);
  protected readonly encoded = signal('');

  protected readonly facts = computed(() => {
    const image = this.image();
    return image
      ? [
          { label: 'File', value: image.name },
          { label: 'Type', value: image.mime },
          { label: 'Size', value: formatBytes(image.size) },
          { label: 'Dimensions', value: image.width && image.height ? `${image.width} x ${image.height} px` : 'Not given' },
          { label: 'As Base64', value: formatBytes(base64Length(image.size)) },
        ]
      : [];
  });
  protected readonly output = computed(() => {
    const image = this.image();
    if (!image) {
      return '';
    }
    switch (this.format()) {
      case 'base64': return image.base64;
      case 'css': return `background-image: url("${image.uri}");`;
      case 'html': return `<img src="${image.uri}" alt=""${image.width && image.height ? ` width="${image.width}" height="${image.height}"` : ''}>`;
      default: return image.uri;
    }
  });
  protected readonly large = computed(() => (this.image()?.size ?? 0) > WORTH_INLINING_BYTES);
  private readonly decodedResult = computed(() => decodeImage(this.encoded()));
  protected readonly decoded = computed(() => this.decodedResult().image);
  protected readonly decodeError = computed(() => this.decodedResult().error);

  protected setMode(id: string): void {
    this.mode.set(id as Mode);
  }

  protected pickFormat(id: string): void {
    this.format.set(id as ImageFormat);
  }

  protected async choose(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (file) {
      await this.load(file);
    }
  }

  protected over(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected async drop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file) {
      await this.load(file);
    }
  }

  protected download(): void {
    const decoded = this.decoded();
    if (!decoded) {
      return;
    }
    const url = URL.createObjectURL(new Blob([decoded.bytes as BlobPart], { type: decoded.mime }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `image.${fileExtension(decoded.mime)}`;
    link.click();
    URL.revokeObjectURL(url);
  }

  protected size(bytes: number): string {
    return formatBytes(bytes);
  }

  private async load(file: File): Promise<void> {
    const mime = mimeOfFile(file.name, file.type);
    if (!mime.startsWith('image/')) {
      this.error.set('That is not an image file. Choose a PNG, JPEG, GIF, WebP, SVG, ICO or AVIF.');
      return;
    }
    if (file.size > MAX_BYTES) {
      this.error.set(`That file is ${formatBytes(file.size)}. Files over ${this.maxLabel} are not read here.`);
      return;
    }
    this.error.set(null);
    this.busy.set(true);
    try {
      const base64 = (await readAsDataUrl(file)).split(',')[1] ?? '';
      const uri = `data:${mime};base64,${base64}`;
      const { width, height } = await measure(uri).catch(() => ({ width: 0, height: 0 }));
      this.image.set({ name: file.name, mime, size: file.size, uri, base64, width, height });
    } catch {
      this.error.set('The file could not be read.');
    } finally {
      this.busy.set(false);
    }
  }
}
