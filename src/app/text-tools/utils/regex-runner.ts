import { Injectable } from '@angular/core';
import { RegexRequest, RegexResponse, runRegex } from './regex-run';

/** A pattern gets this long before the worker is stopped and the run is reported as too slow. */
export const REGEX_TIMEOUT_MS = 1500;

interface Reply {
  readonly id: number;
  readonly response: RegexResponse;
}

/**
 * Runs regular expressions in a Web Worker so a pattern with runaway backtracking can be stopped.
 * Starting a new run while one is still going stops the old one. Without Worker support the run is
 * synchronous on the page.
 */
@Injectable({ providedIn: 'root' })
export class RegexRunner {
  private worker: Worker | null = null;
  private nextId = 0;
  private cancel: (() => void) | null = null;

  /** Resolves with the result, or null when a later run replaced this one. */
  run(request: RegexRequest): Promise<RegexResponse | null> {
    this.stop();
    if (typeof Worker === 'undefined') {
      return Promise.resolve(runRegex(request));
    }
    const worker = this.start();
    const id = ++this.nextId;
    return new Promise<RegexResponse | null>(resolve => {
      const finish = (response: RegexResponse | null): void => {
        clearTimeout(timer);
        worker.removeEventListener('message', onMessage);
        this.cancel = null;
        resolve(response);
      };
      const onMessage = ({ data }: MessageEvent<Reply>): void => {
        if (data.id === id) {
          finish(data.response);
        }
      };
      const timer = setTimeout(() => {
        this.worker?.terminate();
        this.worker = null;
        finish({ ok: false, kind: 'timeout' });
      }, REGEX_TIMEOUT_MS);
      this.cancel = () => finish(null);
      worker.addEventListener('message', onMessage);
      worker.postMessage({ id, request });
    });
  }

  /** Stops the current worker. Its pending run resolves with null. */
  private stop(): void {
    this.cancel?.();
    this.worker?.terminate();
    this.worker = null;
  }

  private start(): Worker {
    this.worker ??= new Worker(new URL('./regex.worker', import.meta.url), { type: 'module' });
    return this.worker;
  }
}
