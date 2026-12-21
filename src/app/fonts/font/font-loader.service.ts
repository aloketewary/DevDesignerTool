import { Injectable } from '@angular/core';
import { FontsData } from '../models/fonts-data';
import { LARGE_SUBSETS } from '../font-language';
import { fontFileUrl, subsetOf, subsetRegularUrl } from '../preview/font-download';
import { sourceOf } from '../font-source';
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

  /**
   * Loads one upright weight so the type tester can show it. Only families whose files we can address
   * (Google Fonts and Fontsource) have per-weight files; for other families this resolves without loading.
   */
  loadWeight(font: FontsData, weight: number, subset?: string): Promise<void> {
    const url = fontFileUrl(font, { variant: String(weight), weight, italic: false, label: String(weight) }, 'woff2', subset);
    if (!url || typeof FontFace === 'undefined') {
      return Promise.resolve();
    }
    const key = `${font.family}|${weight}|${subset ?? ''}`;
    const cached = this.requested.get(key);
    if (cached) {
      return cached;
    }
    const face = new FontFace(font.family, `url(${url})`, { weight: String(weight), style: 'normal' });
    const pending = face.load().then(
      loaded => {
        document.fonts.add(loaded);
      },
      () => {
        this.requested.delete(key);
      }
    );
    this.requested.set(key, pending);
    return pending;
  }

  /**
   * Loads the glyphs of another script so a sample in that language renders in the font. For large
   * Google Fonts scripts (Chinese, Japanese, Korean) with a fixed `text`, Google serves a file with just those
   * characters, a few kilobytes instead of a megabyte. Every other case loads the family's subset file.
   */
  loadSubset(font: FontsData, subset: string, text?: string): Promise<void> {
    const url = subsetRegularUrl(font, subset);
    if (!url || subset === subsetOf(font) || typeof FontFace === 'undefined') {
      return this.load(font);
    }
    const key = `${font.family}|${subset}|${text ?? ''}`;
    const cached = this.requested.get(key);
    if (cached) {
      return cached;
    }
    const useText = !!text && LARGE_SUBSETS.has(subset) && sourceOf(font) === 'google';
    const pending = this.fetchSubset(font, url, useText ? text : undefined).catch(() => {
      this.requested.delete(key);
    });
    this.requested.set(key, pending);
    return pending;
  }

  /** Tries the small per-sample file first when `text` is given, then the family's subset file. */
  private async fetchSubset(font: FontsData, url: string, text?: string): Promise<void> {
    if (text) {
      try {
        if (await this.loadSampleFaces(font, text)) {
          return;
        }
      } catch {
        // Fall through to the full subset file.
      }
    }
    await this.addFace(new FontFace(font.family, `url(${url})`));
  }

  private async addFace(face: FontFace): Promise<void> {
    document.fonts.add(await face.load());
  }

  /** Asks Google Fonts for a file holding only the characters of `text`. Resolves false when it has none. */
  private async loadSampleFaces(font: FontsData, text: string): Promise<boolean> {
    const family = encodeURIComponent(font.family).replace(/%20/g, '+');
    const response = await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`);
    if (!response.ok) {
      return false;
    }
    const blocks = [...(await response.text()).matchAll(/@font-face\s*\{([^}]*)\}/g)].map(match => match[1]);
    const faces = blocks.flatMap(block => {
      const src = /url\((https:[^)]+)\)/.exec(block)?.[1];
      const range = /unicode-range:\s*([^;]+);/.exec(block)?.[1];
      return src ? [new FontFace(font.family, `url(${src})`, range ? { unicodeRange: range } : {})] : [];
    });
    if (!faces.length) {
      return false;
    }
    await Promise.all(faces.map(face => this.addFace(face)));
    return true;
  }
}
