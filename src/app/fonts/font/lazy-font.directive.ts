import { Directive, ElementRef, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { FontsData } from '../models/fonts-data';
import { FontLoaderService } from './font-loader.service';

/** Loads the font for a row once the row scrolls near the viewport. */
@Directive({ selector: '[appLazyFont]' })
export class LazyFontDirective implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private loader = inject(FontLoaderService);

  @Input('appLazyFont') font: FontsData;
  private observer: IntersectionObserver;

  ngOnInit() {
    if (typeof IntersectionObserver === 'undefined') {
      this.loader.load(this.font);
      return;
    }
    this.observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        this.loader.load(this.font);
        this.observer.disconnect();
      }
    }, { rootMargin: '300px' });
    this.observer.observe(this.el.nativeElement);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
  }
}
