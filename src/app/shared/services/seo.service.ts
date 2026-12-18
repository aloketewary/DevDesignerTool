import { DOCUMENT, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Meta } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { Constants } from '../class/constants';
import { pageTitle } from './app-title-strategy';

/**
 * Keeps the description, robots, canonical and social tags in step with the current route.
 * Routes opt in through `data`: `description` (string) and `noindex` (true to hide from search).
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  constructor() {
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.update());
  }

  private update(): void {
    const leaf = this.leafRoute(this.router.routerState.snapshot.root);
    const title = pageTitle(leaf.title);
    const description = typeof leaf.data['description'] === 'string'
      ? leaf.data['description']
      : Constants.DEFAULT_DESCRIPTION;
    const url = this.canonicalUrl();

    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: leaf.data['noindex'] === true ? 'noindex, nofollow' : 'index, follow' });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.setCanonical(url);
  }

  private leafRoute(snapshot: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
    let current = snapshot;
    while (current.firstChild) {
      current = current.firstChild;
    }
    return current;
  }

  /** Canonical URL without query or fragment, so `?c=` color states do not count as separate pages. */
  private canonicalUrl(): string {
    const path = this.router.url.split(/[?#]/)[0] || '/';
    return `${Constants.SITE_URL}${path}`;
  }

  private setCanonical(url: string): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.rel = 'canonical';
      this.doc.head.appendChild(link);
    }
    link.href = url;
  }
}
