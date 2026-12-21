import { Directive, ElementRef, Input, OnChanges, OnDestroy, OnInit, inject } from '@angular/core';
import { FontsData } from '../models/fonts-data';
import { FontLoaderService } from './font-loader.service';

/**
 * Loads the font for a row once the row scrolls near the viewport. With a script subset set, it loads that
 * script's glyphs too, and again when the subset or sample text changes after the row was first shown.
 */
@Directive({ selector: '[appLazyFont]' })
export class LazyFontDirective implements OnInit, OnChanges, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private loader = inject(FontLoaderService);

  @Input('appLazyFont') font: FontsData;
  /** Catalog subset to load for the selected language, for example `japanese`. */
  @Input() lazyFontSubset: string | null = null;
  /** Fixed sample text, which lets large scripts load a tiny file. Leave empty when the reader types their own. */
  @Input() lazyFontText: string | null = null;

  private observer: IntersectionObserver;
  private seen = false;

  ngOnInit() {
    if (typeof IntersectionObserver === 'undefined') {
      this.seen = true;
      this.load();
      return;
    }
    this.observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        this.seen = true;
        this.load();
        this.observer.disconnect();
      }
    }, { rootMargin: '300px' });
    this.observer.observe(this.el.nativeElement);
  }

  ngOnChanges() {
    if (this.seen) {
      this.load();
    }
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }

  private load() {
    if (this.lazyFontSubset) {
      void this.loader.loadSubset(this.font, this.lazyFontSubset, this.lazyFontText ?? undefined);
    } else {
      void this.loader.load(this.font);
    }
  }
}
