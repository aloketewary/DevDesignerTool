import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, effect, ElementRef, inject, linkedSignal, signal, viewChild
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { TuiButton, TuiSlider, TuiTextfield, TuiTitle } from '@taiga-ui/core';
import { TuiSegmented, TuiSelect, TuiTextarea } from '@taiga-ui/kit';
import { TuiHeader } from '@taiga-ui/layout';
import { map } from 'rxjs';
import { generateScheme } from '../../colors/utils/palette-generator';
import { themeStyle, themeVariables } from '../../colors/utils/theme-vars';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { StateMessageComponent } from '../../shared/components/state-message/state-message.component';
import { UiService } from '../../shared/services/ui.service';
import { FontLoaderService } from '../font/font-loader.service';
import { findFontById } from '../font-id';
import { languageById, languagesOf, subsetFor } from '../font-language';
import { sourceLabel, sourceOf } from '../font-source';
import { ProjectService } from '../../shared/services/project.service';
import { createZip } from '../../shared/utils/zip';
import { downloadBlob } from '../../shared/utils/download';
import {
  canDownloadFiles, DOWNLOAD_FORMATS, DownloadFormat, downloadVariants, embedSnippets, fontFileName, fontFileUrl, fontNotice,
  officialPageUrl, subsetOf
} from './font-download';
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
  styleUrls: ['./font-preview.component.scss', './font-preview-tools.component.scss'],
  imports: [
    FormsModule, RouterLink, TranslatePipe, TuiButton, TuiHeader, TuiSegmented, TuiSelect, TuiSlider, TuiTextarea, TuiTextfield,
    TuiTitle,
    SkeletonComponent, StateMessageComponent
  ]
})
export class FontPreviewComponent {
  private readonly uiService = inject(UiService);
  private readonly loader = inject(FontLoaderService);
  private readonly router = inject(Router);
  private readonly project = inject(ProjectService);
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
  protected readonly sourceName = computed(() => {
    const font = this.font();
    return font ? sourceLabel(sourceOf(font)) : '';
  });
  protected readonly license = computed(() => this.font()?.license ?? '');
  protected readonly scripts = computed(() => this.font()?.subsets ?? []);
  /** Family first so the text uses the selected font, then the generic fallback for its category. */
  protected readonly fontFamily = computed(() => {
    const font = this.font();
    return font ? `"${font.family}", ${font.category}` : 'system-ui, sans-serif';
  });
  protected readonly variants = computed(() => {
    const font = this.font();
    return font ? downloadVariants(font) : [];
  });
  protected readonly canDownload = computed(() => {
    const font = this.font();
    return !!font && canDownloadFiles(font);
  });
  protected readonly uprightVariants = computed(() => this.variants().filter(entry => !entry.italic));
  protected readonly italicVariants = computed(() => this.variants().filter(entry => entry.italic));
  protected readonly formats = DOWNLOAD_FORMATS;
  protected readonly format = signal<DownloadFormat>('woff2');
  /** Variants ticked for download. Resets to the regular style whenever the family changes. */
  protected readonly picked = linkedSignal<ReadonlySet<string>>(() => {
    const all = this.variants();
    const first = all.find(entry => entry.variant === 'regular') ?? all[0];
    return new Set(first ? [first.variant] : []);
  });
  private readonly englishSample = toSignal(inject(TranslateService).stream('FONTS_PREVIEW.TESTER.SAMPLE'), { initialValue: '' });
  /** The language's sample sentence, or the English one for Latin. */
  protected readonly testerSample = computed(() => this.testerLanguage()?.sample ?? this.englishSample());
  /** Text in the tester. It starts as the sample and returns to it when the language or font changes. */
  protected readonly testerText = linkedSignal(() => this.testerSample());
  /** Starts smaller on phones, where 56 px would wrap the sample onto many lines. */
  protected readonly testerSize = signal(typeof window !== 'undefined' && window.innerWidth < 600 ? 36 : 56);
  protected readonly testerMin = 16;
  protected readonly testerMax = 160;
  /** Upright weights the tester can switch between. Only families with per-weight files qualify. */
  protected readonly testerWeights = computed(() => this.canDownload() ? this.uprightVariants().map(entry => entry.weight) : []);
  protected readonly testerLanguages = computed(() => {
    const font = this.font();
    return font ? languagesOf(font) : [];
  });
  protected readonly testerLanguageId = linkedSignal(() => {
    const all = this.testerLanguages();
    return (all.find(language => language.id === 'latin') ?? all[0])?.id ?? null;
  });
  protected readonly testerLanguageItems = computed(() => this.testerLanguages().map(language => language.label));
  protected readonly testerLanguage = computed(() => languageById(this.testerLanguageId()));
  /** Catalog subset for the chosen language, or undefined when the font's default file already covers it. */
  private readonly testerSubset = computed(() => {
    const font = this.font();
    const language = this.testerLanguage();
    const subset = font && language ? subsetFor(font, language) : null;
    return subset && subset !== subsetOf(font!) ? subset : undefined;
  });
  protected readonly testerWeight = linkedSignal(() => {
    const weights = this.testerWeights();
    return weights.includes(400) ? 400 : (weights[0] ?? 400);
  });
  protected readonly downloadState = signal<'idle' | 'busy' | 'error'>('idle');
  protected readonly officialUrl = computed(() => {
    const font = this.font();
    return font ? officialPageUrl(font) : '';
  });
  protected readonly snippets = computed(() => {
    const font = this.font();
    return font ? embedSnippets(font) : [];
  });
  protected readonly snippetId = signal<string>('link');
  protected readonly snippet = computed(() => this.snippets().find(item => item.id === this.snippetId()) ?? this.snippets()[0] ?? null);
  protected readonly snippetIndex = computed(() => Math.max(0, this.snippets().findIndex(item => item.id === this.snippet()?.id)));
  protected readonly copied = signal<'idle' | 'done' | 'failed'>('idle');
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
  private readonly getFontRef = viewChild<ElementRef<HTMLElement>>('getFont');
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
    effect(() => {
      const font = this.font();
      const weight = this.testerWeight();
      if (font && weight !== 400 && this.canDownload()) {
        void this.loader.loadWeight(font, weight, this.testerSubset());
      }
    });
    effect(() => {
      const font = this.font();
      const subset = this.testerSubset();
      if (font && subset) {
        void this.loader.loadSubset(font, subset);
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

  protected setTesterSize(event: Event): void {
    this.testerSize.set(Number((event.target as HTMLInputElement).value));
  }

  /** Scrolls the download and embed options into view from the sticky header. */
  protected showGetFont(): void {
    this.getFontRef()?.nativeElement.scrollIntoView({ behavior: this.reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  /** Scrolls to one page of the document: 0 is the specimen, then one page per flyer design. */
  protected jumpToPage(index: number): void {
    const pages = this.documentRef()?.nativeElement.querySelectorAll<HTMLElement>('.page');
    pages?.[index]?.scrollIntoView({ behavior: this.reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  /** Picks a tester language by the label the select shows. */
  protected setTesterLanguage(label: string | null): void {
    const language = this.testerLanguages().find(item => item.label === label);
    if (language) {
      this.testerLanguageId.set(language.id);
    }
  }

  protected selectSnippet(index: number): void {
    const item = this.snippets()[index];
    if (item) {
      this.snippetId.set(item.id);
      this.copied.set('idle');
    }
  }

  protected toggleVariant(variant: string): void {
    this.picked.update(current => {
      const next = new Set(current);
      if (!next.delete(variant)) {
        next.add(variant);
      }
      return next;
    });
  }

  protected pickAll(): void {
    this.picked.set(new Set(this.variants().map(entry => entry.variant)));
  }

  /**
   * Downloads the ticked styles. One style is saved as the font file itself. Several are zipped with a
   * notice that keeps the license and source next to the files.
   */
  protected async download(): Promise<void> {
    const font = this.font();
    if (!font || this.downloadState() === 'busy') {
      return;
    }
    const format = this.format();
    const chosen = this.variants().filter(entry => this.picked().has(entry.variant));
    if (!chosen.length) {
      return;
    }
    this.downloadState.set('busy');
    try {
      const files = await Promise.all(chosen.map(async entry => {
        const url = fontFileUrl(font, entry, format);
        const response = url ? await fetch(url) : null;
        if (!response?.ok) {
          throw new Error(`Could not fetch ${entry.label}`);
        }
        return { path: fontFileName(font, entry, format), bytes: new Uint8Array(await response.arrayBuffer()) };
      }));
      if (files.length === 1) {
        downloadBlob(new Blob([files[0].bytes]), files[0].path);
      } else {
        const folder = font.family.replace(/[^a-z0-9]+/gi, '');
        downloadBlob(
          createZip([...files.map(file => ({ ...file, path: `${folder}/${file.path}` })), { path: `${folder}/NOTICE.txt`, text: fontNotice(font) }]),
          `${folder}.zip`
        );
      }
      this.downloadState.set('idle');
    } catch {
      this.downloadState.set('error');
    }
  }

  protected async copySnippet(): Promise<void> {
    const code = this.snippet()?.code;
    if (!code) {
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      this.copied.set('done');
    } catch {
      this.copied.set('failed');
    }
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

  /** Makes this family the project font and opens the Kit, which starts from it. */
  protected useInKit(): void {
    const font = this.font();
    if (font) {
      this.project.setFont(font.family);
      void this.router.navigateByUrl('/kit');
    }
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
