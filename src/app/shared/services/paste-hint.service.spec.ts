import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Detection } from '../utils/detect-input';
import { HINT_VISIBLE_MS, MIN_GLOBAL_PASTE, PasteHintService } from './paste-hint.service';
import { ToolInputService } from './tool-input.service';

@Component({ template: '' })
class BlankComponent { }

const JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

describe('PasteHintService', () => {
  let service: PasteHintService;
  let router: Router;
  let listener: (event: Event) => void;

  /** Lets the answer to a paste arrive. The detector is already loaded, so this takes only a few microtasks. */
  const flush = async (): Promise<void> => {
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }
  };

  /** Dispatches a real paste event on `target`, which the service reads like the one the page receives. */
  const paste = async (text: string, target: HTMLElement = document.body): Promise<void> => {
    const data = new DataTransfer();
    data.setData('text/plain', text);
    target.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    await flush();
  };

  beforeEach(async () => {
    jasmine.clock().install();
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: BlankComponent }])] });
    service = TestBed.inject(PasteHintService);
    await service.loadDetector();
    router = TestBed.inject(Router);
    listener = event => service.handleGlobalPaste(event as ClipboardEvent);
    document.addEventListener('paste', listener);
  });

  afterEach(() => {
    document.removeEventListener('paste', listener);
    (document.activeElement as HTMLElement | null)?.blur();
    jasmine.clock().uninstall();
  });

  describe('hintFor', () => {
    it('offers the tool that fits strongly', async () => {
      const hint = await service.hintFor(JWT, '/text/base64');
      expect(hint?.text).toBe(JWT);
      expect(hint?.detections.map(item => item.path)).toEqual(['/text/jwt']);
    });

    it('does not offer the tool that is already open', async () => {
      expect(await service.hintFor(JWT, '/text/jwt')).toBeNull();
    });

    it('does not offer the JSON formatter inside a JSON tool, but does elsewhere', async () => {
      expect(await service.hintFor('{"a":1}', '/json/schema')).toBeNull();
      expect((await service.hintFor('{"a":1}', '/text/base64'))?.detections.map(item => item.path)).toEqual(['/json/format']);
    });

    it('still offers another tool for JSON that is a spec, inside a JSON tool', async () => {
      expect((await service.hintFor('{"openapi":"3.0.0"}', '/json/format'))?.detections.map(item => item.path)).toEqual(['/json/openapi']);
    });

    it('stays quiet in tools where any text is normal', async () => {
      for (const path of ['/text/regex', '/text/hash', '/text/lines', '/text/separator', '/json/compare', '/ai/tokens']) {
        expect(await service.hintFor(JWT, path)).withContext(path).toBeNull();
      }
    });

    it('offers only strong matches', async () => {
      expect(await service.hintFor('1700000000', '/text/base64')).toBeNull();
      expect(await service.hintFor('hello world', '/text/base64')).toBeNull();
    });
  });

  describe('a paste on the page', () => {
    it('floats a suggestion for text that fits a tool', async () => {
      await paste(JWT);
      expect(service.hint()?.detections[0].path).toBe('/text/jwt');
    });

    it('ignores a short paste and text that fits nothing', async () => {
      await paste('x'.repeat(MIN_GLOBAL_PASTE - 1));
      expect(service.hint()).toBeNull();
      await paste('just some ordinary words here');
      expect(service.hint()).toBeNull();
    });

    it('leaves a paste into a field alone', async () => {
      const input = document.body.appendChild(document.createElement('input'));
      const area = document.body.appendChild(document.createElement('textarea'));
      await paste(JWT, input);
      await paste(JWT, area);
      expect(service.hint()).toBeNull();
      input.remove();
      area.remove();
    });

    it('leaves a paste alone while a field has focus, and into editable content', async () => {
      const input = document.body.appendChild(document.createElement('input'));
      input.focus();
      await paste(JWT);
      expect(service.hint()).toBeNull();
      input.remove();
      const editable = document.body.appendChild(document.createElement('div'));
      Object.defineProperty(editable, 'isContentEditable', { value: true });
      await paste(JWT, editable);
      expect(service.hint()).toBeNull();
      editable.remove();
    });

    it('does nothing when the page already prevented the paste', async () => {
      document.body.addEventListener('paste', event => event.preventDefault(), { once: true });
      await paste(JWT);
      expect(service.hint()).toBeNull();
    });

    it('goes away on its own, and a newer paste replaces an older one', async () => {
      await paste(JWT);
      jasmine.clock().tick(HINT_VISIBLE_MS - 1);
      expect(service.hint()).not.toBeNull();
      jasmine.clock().tick(2);
      expect(service.hint()).toBeNull();
      await paste(JWT);
      jasmine.clock().tick(HINT_VISIBLE_MS - 1000);
      await paste('curl https://example.com');
      jasmine.clock().tick(HINT_VISIBLE_MS - 1000);
      expect(service.hint()?.detections[0].path).toBe('/text/curl');
    });

    it('keeps the answer for the newest paste when two arrive together', async () => {
      const first = new DataTransfer();
      first.setData('text/plain', JWT);
      const second = new DataTransfer();
      second.setData('text/plain', 'curl https://example.com');
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: first, bubbles: true, cancelable: true }));
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: second, bubbles: true, cancelable: true }));
      await flush();
      expect(service.hint()?.detections[0].path).toBe('/text/curl');
    });

    it('drops an answer that arrives after the suggestion was dismissed', async () => {
      const data = new DataTransfer();
      data.setData('text/plain', JWT);
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      service.dismiss();
      await flush();
      expect(service.hint()).toBeNull();
    });

    it('goes away when the user navigates', async () => {
      jasmine.clock().uninstall();
      await paste(JWT);
      expect(service.hint()).not.toBeNull();
      await router.navigateByUrl('/anywhere');
      expect(service.hint()).toBeNull();
      jasmine.clock().install();
    });

    it('does not suggest the tool the user is already on', async () => {
      jasmine.clock().uninstall();
      await router.navigateByUrl('/text/jwt?x=1');
      await paste(JWT);
      expect(service.hint()).toBeNull();
      jasmine.clock().install();
    });
  });

  describe('open', () => {
    const detection = (extra: Partial<Detection> = {}): Detection => ({ kind: 'jwt', path: '/text/jwt', labelKey: 'TEXT.TOOL.jwt', confidence: 'high', ...extra });

    it('hands the text to the tool, opens it, and clears the suggestion', async () => {
      const navigate = spyOn(router, 'navigate').and.resolveTo(true);
      await paste(JWT);
      service.open(detection(), JWT);
      expect(service.hint()).toBeNull();
      expect(TestBed.inject(ToolInputService).take('/text/jwt')).toEqual({ text: JWT, direction: undefined });
      expect(navigate).toHaveBeenCalledWith(['/text/jwt'], { queryParams: undefined });
    });

    it('hands over the cleaned text and the decode direction when the detection has them', async () => {
      spyOn(router, 'navigate').and.resolveTo(true);
      service.open(detection({ path: '/text/base64', kind: 'base64', text: 'cleaned', direction: 'decode' }), 'raw');
      expect(TestBed.inject(ToolInputService).take('/text/base64')).toEqual({ text: 'cleaned', direction: 'decode' });
    });

    it('puts the color in the address and hands over nothing', async () => {
      const navigate = spyOn(router, 'navigate').and.resolveTo(true);
      service.open(detection({ kind: 'color', path: '/colors/inspector', queryParams: { c: '#ff8800' } }), '#ff8800');
      expect(TestBed.inject(ToolInputService).take('/colors/inspector')).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/colors/inspector'], { queryParams: { c: '#ff8800' } });
    });

    it('never writes the text to storage or the address', async () => {
      spyOn(router, 'navigate').and.resolveTo(true);
      const setItem = spyOn(Storage.prototype, 'setItem');
      service.open(detection(), JWT);
      expect(setItem).not.toHaveBeenCalled();
    });
  });
});
