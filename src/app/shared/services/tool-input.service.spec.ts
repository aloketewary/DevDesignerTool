import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HANDOFF_TTL_MS, IncomingInput, receiveInput, ToolInputService } from './tool-input.service';

describe('ToolInputService', () => {
  let service: ToolInputService;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 0, 1));
    service = TestBed.inject(ToolInputService);
  });

  afterEach(() => jasmine.clock().uninstall());

  it('gives the text to the tool it was sent to, once', () => {
    service.send('/text/jwt', { text: 'abc' });
    expect(service.take('/text/jwt')).toEqual({ text: 'abc' });
    expect(service.take('/text/jwt')).toBeNull();
  });

  it('keeps the direction with the text', () => {
    service.send('/text/base64', { text: 'aGk=', direction: 'decode' });
    expect(service.take('/text/base64')).toEqual({ text: 'aGk=', direction: 'decode' });
  });

  it('leaves text meant for another tool alone', () => {
    service.send('/text/jwt', { text: 'abc' });
    expect(service.take('/json/format')).toBeNull();
    expect(service.take('/text/jwt')).toEqual({ text: 'abc' });
  });

  it('replaces older text with newer text', () => {
    service.send('/text/jwt', { text: 'old' });
    service.send('/json/format', { text: 'new' });
    expect(service.take('/text/jwt')).toBeNull();
    expect(service.take('/json/format')).toEqual({ text: 'new' });
  });

  it('drops text nobody picked up in time, so it cannot appear in a tool opened later', () => {
    service.send('/text/jwt', { text: 'abc' });
    jasmine.clock().tick(HANDOFF_TTL_MS - 1);
    expect(service.take('/text/other')).toBeNull();
    jasmine.clock().tick(2);
    expect(service.take('/text/jwt')).toBeNull();
  });

  it('has nothing to give before anything is sent', () => {
    expect(service.take('/text/jwt')).toBeNull();
  });

  it('does not write to the address or to storage', () => {
    const setItem = spyOn(Storage.prototype, 'setItem');
    const url = location.href;
    service.send('/text/jwt', { text: 'secret' });
    service.take('/text/jwt');
    expect(setItem).not.toHaveBeenCalled();
    expect(location.href).toBe(url);
  });

  describe('receiveInput', () => {
    const setup = (initial: string) => {
      const path = signal(initial);
      const received: IncomingInput[] = [];
      TestBed.runInInjectionContext(() => receiveInput(path, input => received.push(input)));
      TestBed.tick();
      return { path, received };
    };

    it('takes text that was waiting when the tool opened', () => {
      service.send('/text/jwt', { text: 'abc' });
      const { received } = setup('/text/jwt');
      expect(received).toEqual([{ text: 'abc' }]);
    });

    it('takes text sent while the tool is open', () => {
      const { received } = setup('/text/jwt');
      expect(received).toEqual([]);
      service.send('/text/jwt', { text: 'later' });
      TestBed.tick();
      expect(received).toEqual([{ text: 'later' }]);
    });

    it('takes text when the tool switches to the page it was meant for', () => {
      const { path, received } = setup('/text/base64');
      service.send('/text/jwt', { text: 'abc' });
      TestBed.tick();
      expect(received).toEqual([]);
      path.set('/text/jwt');
      TestBed.tick();
      expect(received).toEqual([{ text: 'abc' }]);
    });

    it('ignores text for other pages and takes each text once', () => {
      const { received } = setup('/text/jwt');
      service.send('/json/format', { text: 'x' });
      TestBed.tick();
      expect(received).toEqual([]);
      service.send('/text/jwt', { text: 'y' });
      TestBed.tick();
      TestBed.tick();
      expect(received).toEqual([{ text: 'y' }]);
    });
  });
});
