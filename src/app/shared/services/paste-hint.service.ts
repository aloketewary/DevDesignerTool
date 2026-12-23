import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import type { Detection } from '../utils/detect-input';
import { ToolInputService } from './tool-input.service';

/** What was pasted and the tools that fit it. */
export interface PasteHint {
  readonly text: string;
  readonly detections: readonly Detection[];
}

/** A paste shorter than this outside a field is not worth a suggestion. */
export const MIN_GLOBAL_PASTE = 8;
/** How long the floating suggestion stays before it goes away on its own. */
export const HINT_VISIBLE_MS = 15_000;

/**
 * Tools where almost any text is a normal thing to paste, so a suggestion would only get in the way.
 * JSON in a JSON tool is also expected, which `hintFor` handles separately.
 */
const FREE_TEXT_TOOLS: ReadonlySet<string> = new Set(['/text/regex', '/text/hash', '/text/lines', '/text/separator', '/json/compare', '/ai/tokens']);

/**
 * Looks at pasted text and offers the tool that fits, one click away. Used for pastes outside any field
 * (the floating suggestion) and for pastes into a tool's own input (an inline banner). Nothing is stored or sent.
 */
@Injectable({ providedIn: 'root' })
export class PasteHintService {
  private readonly router = inject(Router);
  private readonly toolInput = inject(ToolInputService);
  private readonly document = inject(DOCUMENT);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private detector: Promise<typeof import('../utils/detect-input')> | null = null;
  /** Counts pastes, so a slow answer for an older paste cannot replace the answer for a newer one. */
  private latest = 0;

  /** The floating suggestion, or null when none is showing. */
  readonly hint = signal<PasteHint | null>(null);

  constructor() {
    this.router.events.pipe(
      filter(event => event instanceof NavigationStart),
      takeUntilDestroyed()
    ).subscribe(() => this.dismiss());
  }

  /**
   * Loads the detector the first time something is pasted. It is a separate chunk because it carries the cron and
   * IP parsers, which the app does not need until then.
   */
  loadDetector(): Promise<typeof import('../utils/detect-input')> {
    this.detector ??= import('../utils/detect-input');
    return this.detector;
  }

  /**
   * The suggestion for `text` pasted on the page at `currentPath`, or null. Only strong matches are offered,
   * never the tool already open, and not JSON inside a JSON tool or anything inside a free-text tool.
   */
  async hintFor(text: string, currentPath: string): Promise<PasteHint | null> {
    if (FREE_TEXT_TOOLS.has(currentPath) || !text.trim()) {
      return null;
    }
    const { detectInput } = await this.loadDetector();
    const detections = detectInput(text).filter(item =>
      item.confidence === 'high'
      && item.path !== currentPath
      && !(item.kind === 'json' && currentPath.startsWith('/json/'))
    );
    return detections.length ? { text, detections } : null;
  }

  /** Handles a paste on the page itself. A paste into a field is the field's business and is ignored. */
  handleGlobalPaste(event: ClipboardEvent): void {
    if (event.defaultPrevented || this.isEditable(event.target) || this.isEditable(this.document.activeElement)) {
      return;
    }
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (text.trim().length < MIN_GLOBAL_PASTE) {
      return;
    }
    const paste = ++this.latest;
    void this.hintFor(text, this.router.url.split(/[?#]/)[0]).then(hint => {
      if (hint && paste === this.latest) {
        this.show(hint);
      }
    });
  }

  /** Opens a tool with `text` in it, and clears the floating suggestion. A tool that reads its input from the address gets no text. */
  open(detection: Pick<Detection, 'path' | 'queryParams' | 'text' | 'direction'>, text: string): void {
    this.dismiss();
    if (!detection.queryParams) {
      this.toolInput.send(detection.path, { text: detection.text ?? text, direction: detection.direction });
    }
    void this.router.navigate([detection.path], { queryParams: detection.queryParams });
  }

  dismiss(): void {
    this.latest++;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.hint.set(null);
  }

  private show(hint: PasteHint): void {
    this.dismiss();
    this.hint.set(hint);
    this.timer = setTimeout(() => this.dismiss(), HINT_VISIBLE_MS);
  }

  private isEditable(target: EventTarget | null): boolean {
    return target instanceof HTMLElement
      && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
  }
}
