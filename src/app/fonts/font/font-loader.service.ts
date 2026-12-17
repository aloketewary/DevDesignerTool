import { Injectable } from '@angular/core';
import { FontsData } from '../models/fonts-data';
/** Loads a font file on demand so the Fonts page can preview families without fetching all of them. */
@Injectable({ providedIn: 'root' })
export class FontLoaderService {
  private readonly requested = new Map<string, Promise<void>>();
  /**
   * Starts loading the regular file once per family. The promise resolves when the face is ready, or
   * without error when the file cannot load, so callers can render with a fallback font.
   */
  load(font: FontsData): Promise<void> {
    const url = font.files?.regular;
    if (!url || typeof FontFace === 'undefined') {
      return Promise.resolve();
    }
    const cached = this.requested.get(font.family);
    if (cached) {
      return cached;
    }
    const face = new FontFace(font.family, `url(${url.replace(/^http:/, 'https:')})`);
    const pending = face.load().then(
      loaded => {
        document.fonts.add(loaded);
      },
      () => {
        this.requested.delete(font.family);
      }
    );
    this.requested.set(font.family, pending);
    return pending;
  }
}
