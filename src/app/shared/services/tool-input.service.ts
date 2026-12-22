import { effect, inject, Injectable, signal, untracked } from '@angular/core';

/** Text to put in a tool when it opens, and how it should read it. */
export interface IncomingInput {
  readonly text: string;
  /** Open the tool in its decode mode, for tools that have one (Base64, URL). */
  readonly direction?: 'decode';
}

/** How long a handed-over text waits for its tool to open. After that it is dropped. */
export const HANDOFF_TTL_MS = 10_000;

/**
 * Carries text from one place to the tool that was chosen for it, such as a pasted token to the JWT decoder.
 * It holds one item, in memory only: nothing goes into the address, the history or storage, so a pasted secret
 * leaves no trace. A tool takes its text once when it opens. Text meant for another tool is left alone.
 */
@Injectable({ providedIn: 'root' })
export class ToolInputService {
  private pending: { readonly path: string; readonly input: IncomingInput; readonly at: number } | null = null;

  /** Counts the texts sent, so a tool that is already open can notice a new one. */
  readonly sent = signal(0);

  /** Keeps `input` for the tool at `path`, replacing anything still waiting. */
  send(path: string, input: IncomingInput): void {
    this.pending = { path, input, at: Date.now() };
    this.sent.update(count => count + 1);
  }

  /** The text waiting for the tool at `path`, if any and still fresh. Taking it removes it. */
  take(path: string): IncomingInput | null {
    const pending = this.pending;
    if (!pending) {
      return null;
    }
    if (Date.now() - pending.at > HANDOFF_TTL_MS) {
      this.pending = null;
      return null;
    }
    if (pending.path !== path) {
      return null;
    }
    this.pending = null;
    return pending.input;
  }
}

/**
 * Lets a tool take the text sent to it: when it opens, whenever `path()` changes, and whenever something new is
 * sent while it is open. Call it in the constructor of the tool's component. `apply` puts the text in the tool.
 */
export function receiveInput(path: () => string, apply: (input: IncomingInput) => void): void {
  const service = inject(ToolInputService);
  effect(() => {
    service.sent();
    const current = path();
    untracked(() => {
      const incoming = service.take(current);
      if (incoming) {
        apply(incoming);
      }
    });
  });
}
