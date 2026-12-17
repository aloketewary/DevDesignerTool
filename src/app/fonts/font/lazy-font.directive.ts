import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { FontsData } from '../models/fonts-data';
import { FontLoaderService } from './font-loader.service';

/** Loads the font for a row once the row scrolls near the viewport. */
@Directive({
  standalone: false,
  selector: '[appLazyFont]'
})
export class LazyFontDirective implements OnInit, OnDestroy {
  @Input('appLazyFont') font: FontsData;
  private observer: IntersectionObserver;

  constructor(private el: ElementRef<HTMLElement>, private loader: FontLoaderService) { }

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
