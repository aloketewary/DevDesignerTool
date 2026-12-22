import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TuiButton, TuiError, TuiSlider } from '@taiga-ui/core';
import { TuiInputColor } from '@taiga-ui/kit';
import { parseColor, pastedColor } from '../../utils/color-tools';
import { colorDifference, simulateHex, simulateImageData, visionLabel, VisionKind, VISIONS } from '../../utils/color-vision';
import { contrastRatio } from '../../utils/color-utils';

interface Card {
  readonly id: VisionKind;
  readonly label: string;
  readonly note: string;
  readonly fg: string;
  readonly bg: string;
  readonly ratio: string;
  readonly passes: boolean;
  /** CIEDE2000 distance between the two colors as seen. */
  readonly difference: number;
}

interface Picture {
  readonly id: VisionKind;
  readonly label: string;
  readonly uri: string;
}

const MAX_WIDTH = 480;
const MAX_HEIGHT = 320;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const SWATCHES = ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#fb8c00', '#8e24aa'];

/** A hue strip, six common colors and a red and green status pair, which is where color blindness bites most. */
function sampleImage(): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 180;
  const context = canvas.getContext('2d')!;
  const hues = context.createLinearGradient(0, 0, 360, 0);
  for (let step = 0; step <= 12; step++) {
    hues.addColorStop(step / 12, `hsl(${step * 30}, 85%, 50%)`);
  }
  context.fillStyle = hues;
  context.fillRect(0, 0, 360, 60);
  SWATCHES.forEach((color, index) => {
    context.fillStyle = color;
    context.fillRect(index * 60, 60, 60, 60);
  });
  context.fillStyle = '#d32f2f';
  context.fillRect(0, 120, 180, 60);
  context.fillStyle = '#388e3c';
  context.fillRect(180, 120, 180, 60);
  context.fillStyle = '#ffffff';
  context.font = 'bold 20px sans-serif';
  context.textBaseline = 'middle';
  context.fillText('Error', 56, 150);
  context.fillText('Success', 232, 150);
  return context.getImageData(0, 0, 360, 180);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The browser could not read this as an image.'));
    image.src = url;
  });
}

/** The image scaled down to fit the preview, as pixel data. */
function scaledPixels(image: HTMLImageElement): ImageData {
  const width = image.naturalWidth || 300;
  const height = image.naturalHeight || 150;
  const scale = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function render(source: ImageData, kind: VisionKind, severity: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d')!;
  const output = context.createImageData(source.width, source.height);
  output.data.set(simulateImageData(source.data, kind, severity));
  context.putImageData(output, 0, 0);
  return canvas.toDataURL('image/png');
}

/** Shows a text and background color, and an image, as people with the main kinds of color blindness see them. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-color-vision',
  templateUrl: './vision.component.html',
  styleUrls: ['./vision.component.scss'],
  imports: [FormsModule, TuiError, TuiInputColor, TuiButton, TuiSlider]
})
export class VisionComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly initial = (name: string, fallback: string) =>
    parseColor(this.route.snapshot.queryParamMap.get(name) ?? '')?.hex ?? fallback;

  protected readonly fg = signal(this.initial('fg', '#D32F2F'));
  protected readonly bg = signal(this.initial('bg', '#388E3C'));
  protected readonly fgText = signal(this.fg());
  protected readonly bgText = signal(this.bg());
  protected readonly severity = signal(100);
  protected readonly source = signal<ImageData | null>(sampleImage());
  protected readonly imageError = signal<string | null>(null);

  protected readonly fgInvalid = computed(() => this.fgText().trim() !== '' && parseColor(this.fgText()) === null);
  protected readonly bgInvalid = computed(() => this.bgText().trim() !== '' && parseColor(this.bgText()) === null);

  protected readonly cards = computed<readonly Card[]>(() => {
    const severity = this.severity() / 100;
    return VISIONS.map(vision => {
      const fg = simulateHex(this.fg(), vision.id, severity);
      const bg = simulateHex(this.bg(), vision.id, severity);
      const ratio = contrastRatio(parseColor(fg)!.rgb, parseColor(bg)!.rgb);
      return {
        id: vision.id, label: visionLabel(vision.id, severity), note: vision.note, fg, bg,
        ratio: `${ratio.toFixed(2)}:1`, passes: ratio >= 4.5, difference: colorDifference(fg, bg),
      };
    });
  });
  protected readonly pictures = computed<readonly Picture[]>(() => {
    const source = this.source();
    const severity = this.severity() / 100;
    return source ? VISIONS.map(vision => ({ id: vision.id, label: visionLabel(vision.id, severity), uri: render(source, vision.id, severity) })) : [];
  });

  constructor() {
    effect(() => {
      const queryParams = { fg: this.fg().slice(1).toLowerCase(), bg: this.bg().slice(1).toLowerCase() };
      this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }

  protected onFg(value: string): void {
    this.fgText.set(value);
    const parsed = parseColor(value);
    if (parsed) {
      this.fg.set(parsed.hex);
    }
  }

  protected onBg(value: string): void {
    this.bgText.set(value);
    const parsed = parseColor(value);
    if (parsed) {
      this.bg.set(parsed.hex);
    }
  }

  /** Converts pasted rgb(), hsl(), oklch() or CSS names, which the hex field cannot take as typing. */
  protected onPaste(event: ClipboardEvent, side: 'fg' | 'bg'): void {
    const hex = pastedColor(event);
    if (hex) {
      event.preventDefault();
      this.set(side, hex);
    }
  }

  protected swap(): void {
    const [fg, bg] = [this.fg(), this.bg()];
    this.set('fg', bg);
    this.set('bg', fg);
  }

  protected setSeverity(event: Event): void {
    this.severity.set((event.target as HTMLInputElement).valueAsNumber);
  }

  protected useSample(): void {
    this.source.set(sampleImage());
    this.imageError.set(null);
  }

  protected async load(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.imageError.set('That is not an image file. Choose a PNG, JPEG, GIF, WebP or SVG.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.imageError.set('That image is over 20 MB. Choose a smaller one.');
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      this.source.set(scaledPixels(await loadImage(url)));
      this.imageError.set(null);
    } catch {
      this.imageError.set('The browser could not read this as an image.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  protected delta(value: number): string {
    return value.toFixed(1);
  }

  private set(side: 'fg' | 'bg', hex: string): void {
    const parsed = parseColor(hex);
    if (parsed) {
      (side === 'fg' ? this.fg : this.bg).set(parsed.hex);
      (side === 'fg' ? this.fgText : this.bgText).set(parsed.hex);
    }
  }
}
