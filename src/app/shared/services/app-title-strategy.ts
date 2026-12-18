import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { Constants } from '../class/constants';

/** "<page> | Dev Designer Tool", or the site name alone when the route has no title. */
export function pageTitle(page: string | undefined): string {
  return page ? `${page} | ${Constants.SITE_NAME}` : Constants.SITE_NAME;
}

/** Sets the document title to "<page> | Dev Designer Tool" from each route's `title`. */
@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(pageTitle(this.buildTitle(snapshot)));
  }
}
