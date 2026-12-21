import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { Constants } from '../class/constants';

/** "<page> | Dev Designer Tool", or the site name alone when the route has no title. A title that already names the site is used as is. */
export function pageTitle(page: string | undefined): string {
  if (!page) {
    return Constants.SITE_NAME;
  }
  return page.includes(Constants.SITE_NAME) ? page : `${page} | ${Constants.SITE_NAME}`;
}

/** Sets the document title to "<page> | Dev Designer Tool" from each route's `title`. */
@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(pageTitle(this.buildTitle(snapshot)));
  }
}
