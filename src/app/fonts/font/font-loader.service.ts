import { Injectable } from '@angular/core';
import { FontsData } from '../models/fonts-data';

/** Loads a font file on demand so the Fonts page can preview families without fetching all of them. */
@Injectable({ providedIn: 'root' })
export class FontLoaderService {
  private readonly requested = new Set<string>();

  load(font: FontsData): void {
    const url = font.files?.regular;
    if (!url || this.requested.has(font.family) || typeof FontFace === 'undefined') {
      return;
    }
    this.requested.add(font.family);
    const face = new FontFace(font.family, `url(${url.replace(/^http:/, 'https:')})`);
    face.load().then(loaded => document.fonts.add(loaded)).catch(() => this.requested.delete(font.family));
  }
}
