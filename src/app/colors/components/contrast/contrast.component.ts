import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TuiButton, TuiError, TuiIcon } from '@taiga-ui/core';
import { TuiInputColor } from '@taiga-ui/kit';
import { parseColor, pastedColor, suggestForeground } from '../../utils/color-tools';
import { apcaContrast, apcaGuidance, contrastRatio } from '../../utils/color-utils';

interface Check {
  label: string;
  need: number;
  pass: boolean;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-color-contrast',
  templateUrl: './contrast.component.html',
  styleUrls: ['./contrast.component.scss'],
  imports: [FormsModule, TuiError, TuiInputColor, TuiIcon, TuiButton]
})
export class ContrastComponent {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  private initial = (name: string, fallback: string) =>
    parseColor(this.route.snapshot.queryParamMap.get(name) ?? '')?.hex ?? fallback;

  fg = signal(this.initial('fg', '#5E4B8B'));
  bg = signal(this.initial('bg', '#FFFFFF'));
  fgText = signal(this.fg());
  bgText = signal(this.bg());

  fgInvalid = computed(() => this.fgText().trim() !== '' && parseColor(this.fgText()) === null);
  bgInvalid = computed(() => this.bgText().trim() !== '' && parseColor(this.bgText()) === null);

  private fgRgb = computed(() => parseColor(this.fg())!.rgb);
  private bgRgb = computed(() => parseColor(this.bg())!.rgb);

  ratio = computed(() => contrastRatio(this.fgRgb(), this.bgRgb()));
  ratioLabel = computed(() => `${this.ratio().toFixed(2)}:1`);

  checks = computed<Check[]>(() => {
    const ratio = this.ratio();
    return [
      { label: 'Normal text, AA', need: 4.5, pass: ratio >= 4.5 },
      { label: 'Normal text, AAA', need: 7, pass: ratio >= 7 },
      { label: 'Large text, AA', need: 3, pass: ratio >= 3 },
      { label: 'Large text, AAA', need: 4.5, pass: ratio >= 4.5 },
      { label: 'Icons and UI parts, AA', need: 3, pass: ratio >= 3 }
    ];
  });

  apca = computed(() => apcaContrast(this.fgRgb(), this.bgRgb()));
  apcaLabel = computed(() => `Lc ${this.apca().toFixed(1)}`);
  apcaText = computed(() => apcaGuidance(this.apca()));

  suggestion = computed(() => suggestForeground(this.fg(), this.bg()));
  suggestionRatio = computed(() => {
    const hex = this.suggestion();
    const parsed = hex ? parseColor(hex) : null;
    return parsed ? contrastRatio(parsed.rgb, this.bgRgb()).toFixed(2) : null;
  });
  failsAa = computed(() => this.ratio() < 4.5);

  constructor() {
    effect(() => {
      const queryParams = { fg: this.fg().slice(1).toLowerCase(), bg: this.bg().slice(1).toLowerCase() };
      this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }

  onFg(value: string) {
    this.fgText.set(value);
    const parsed = parseColor(value);
    if (parsed) {
      this.fg.set(parsed.hex);
    }
  }

  onBg(value: string) {
    this.bgText.set(value);
    const parsed = parseColor(value);
    if (parsed) {
      this.bg.set(parsed.hex);
    }
  }

  /** Converts pasted rgb(), hsl(), oklch() or CSS names, which the hex field cannot take as typing. */
  onPasteFg(event: ClipboardEvent) {
    const hex = pastedColor(event);
    if (hex) {
      event.preventDefault();
      this.setFg(hex);
    }
  }

  onPasteBg(event: ClipboardEvent) {
    const hex = pastedColor(event);
    if (hex) {
      event.preventDefault();
      this.setBg(hex);
    }
  }

  setFg(hex: string) {
    const parsed = parseColor(hex);
    if (parsed) {
      this.fg.set(parsed.hex);
      this.fgText.set(parsed.hex);
    }
  }

  setBg(hex: string) {
    const parsed = parseColor(hex);
    if (parsed) {
      this.bg.set(parsed.hex);
      this.bgText.set(parsed.hex);
    }
  }

  swap() {
    const [fg, bg] = [this.fg(), this.bg()];
    this.setFg(bg);
    this.setBg(fg);
  }

  applySuggestion() {
    const hex = this.suggestion();
    if (hex) {
      this.setFg(hex);
    }
  }
}
