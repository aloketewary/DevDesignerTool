import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, signal, viewChild
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TuiButton, TuiTitle } from '@taiga-ui/core';
import { TuiHeader } from '@taiga-ui/layout';
import { map } from 'rxjs';
import { generateScheme } from '../../colors/utils/palette-generator';
import { themeStyle, themeVariables } from '../../colors/utils/theme-vars';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../shared/components/state-message/state-message.component';
import { UiService } from '../../shared/services/ui.service';
import { FontLoaderService } from '../font/font-loader.service';
import { findFontById } from '../font-id';
import { FontsData } from '../models/fonts-data';
import { CHARACTER_SETS, DESIGN_WIDTH, fontWeights, remOf, ROLE_ORDER, TYPE_SCALE } from './font-details';
import { FLYER_LAYOUTS, SAMPLE_KEY, TextRole } from './flyer-layouts';

/** Theme variables shown as chips under the document, in the order they appear on the flyers. */
const SWATCH_VARS = ['--c-background', '--c-surface', '--c-text-primary', '--c-primary', '--c-primary-700', '--c-secondary-200', '--c-accent'];

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Shows one font family as a document: a specimen page with its details, then one page per flyer design. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-font-preview',
  templateUrl: './font-preview.component.html',
  styleUrls: ['./font-preview.component.scss'],
  imports: [RouterLink, TranslatePipe, TuiButton, TuiHeader, TuiTitle, SkeletonComponent, StateMessageComponent]
})
export class FontPreviewComponent {
  private readonly uiService = inject(UiService);
  private readonly loader = inject(FontLoaderService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly layouts = FLYER_LAYOUTS;
  protected readonly sampleKey = SAMPLE_KEY;
  protected readonly roles = ROLE_ORDER;
  protected readonly typeScale = TYPE_SCALE;
  protected readonly characters = CHARACTER_SETS;
  /** The specimen page comes first, then one page per design. */
  protected readonly pageCount = FLYER_LAYOUTS.length + 1;
  private readonly fontId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map(params => params.get('fontId') ?? '')),
    { initialValue: '' }
  );
  protected readonly fonts = rxResource({ stream: () => this.uiService.getFontsData(), defaultValue: [] as FontsData[] });
  protected readonly font = computed(() =>
    findFontById(this.fonts.hasValue() ? this.fonts.value() : [], this.fontId()) ?? null);
  protected readonly hasFile = computed(() => !!this.font()?.files?.regular);
  protected readonly weights = computed(() => {
    const font = this.font();
    return font ? fontWeights(font) : [];
  });
  protected readonly scripts = computed(() => this.font()?.subsets ?? []);
  /** Family first so the text uses the selected font, then the generic fallback for its category. */
  protected readonly fontFamily = computed(() => {
    const font = this.font();
    return font ? `"${font.family}", ${font.category}` : 'system-ui, sans-serif';
  });
  readonly scheme = signal(generateScheme());
  /** Document colors and font as one inline style string. Values are hex or quoted family names. */
  protected readonly documentStyle = computed(() => `${themeStyle(this.scheme())}; font-family: ${this.fontFamily()}`);
  readonly swatches = computed(() => {
    const vars = themeVariables(this.scheme());
    return SWATCH_VARS.map(name => vars[name]);
  });
  /** True when the reader has asked for reduced motion. Parallax and reveal are then off. */
  readonly reduceMotion = signal(false);
  protected readonly motionOn = computed(() => !this.reduceMotion());
  private readonly documentRef = viewChild<ElementRef<HTMLElement>>('documentEl');
  private readonly reducedQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY)
    : null;
  private frame = 0;
  /** Browsers with scroll-linked animations run parallax in CSS, so the script leaves `--parallax` alone. */
  private readonly nativeParallax = typeof CSS !== 'undefined' && CSS.supports('animation-timeline', 'view()');

  constructor() {
    this.reduceMotion.set(this.reducedQuery?.matches ?? false);
    this.reducedQuery?.addEventListener('change', this.onMotionChange);
    // Capture on the document, because the scroll area is an inner element and scroll events do not bubble.
    this.doc.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
    this.destroyRef.onDestroy(() => {
      this.doc.removeEventListener('scroll', this.onScroll, { capture: true });
      this.reducedQuery?.removeEventListener('change', this.onMotionChange);
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    });
    effect(() => {
      const font = this.font();
      if (font) {
        void this.loader.load(font);
      }
    });
    effect(onCleanup => {
      const root = this.documentRef()?.nativeElement;
      if (!root || this.reduceMotion()) {
        return;
      }
      const pages = Array.from(root.querySelectorAll<HTMLElement>('.page'));
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          // `in-view` pauses the shape drift while a page is off screen. `is-revealed` is kept once set.
          entry.target.classList.toggle('in-view', entry.isIntersecting);
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
          }
        }
      }, { threshold: 0.12 });
      pages.forEach(page => observer.observe(page));
      this.updateParallax();
      onCleanup(() => observer.disconnect());
    });
  }

  /** Replaces the palette with a new harmonious scheme. Every page reads it from the document. */
  generate(): void {
    this.scheme.set(generateScheme());
  }

  /** Flyer text size as a percentage of the flyer width, so text scales with the shapes. */
  protected sizeCqw(role: TextRole): number {
    return (TYPE_SCALE[role].px / DESIGN_WIDTH) * 100;
  }

  protected sizeLabel(role: TextRole): string {
    const px = TYPE_SCALE[role].px;
    return `${px} px / ${remOf(px)} rem`;
  }

  protected goToFonts(): void {
    void this.router.navigateByUrl('/fonts');
  }

  private readonly onMotionChange = (event: MediaQueryListEvent): void => {
    this.reduceMotion.set(event.matches);
    if (event.matches) {
      this.documentRef()?.nativeElement.querySelectorAll<HTMLElement>('.page').forEach(page => page.style.removeProperty('--parallax'));
    }
  };

  /** Coalesces scroll events into one frame. Scroll only schedules work, so it never runs layout itself. */
  private readonly onScroll = (): void => {
    if (this.frame || this.reduceMotion() || this.nativeParallax) {
      return;
    }
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.updateParallax();
    });
  };

  /**
   * Sets `--parallax` on each page from -1 (page far below the viewport center) to 1 (far above). The
   * shapes and backdrop read it in CSS, so each layer moves at its own speed. All rects are read before
   * any style is written, so the frame does one layout read and no forced reflow.
   */
  private updateParallax(): void {
    const root = this.documentRef()?.nativeElement;
    if (!root || this.reduceMotion() || this.nativeParallax) {
      return;
    }
    const pages = Array.from(root.querySelectorAll<HTMLElement>('.page'));
    const viewportHalf = window.innerHeight / 2;
    const measured = pages.map(page => {
      const rect = page.getBoundingClientRect();
      return { page, center: rect.top + rect.height / 2, half: rect.height / 2 };
    });
    for (const { page, center, half } of measured) {
      const progress = Math.max(-1, Math.min(1, (center - viewportHalf) / (viewportHalf + half)));
      page.style.setProperty('--parallax', progress.toFixed(3));
    }
  }
}
