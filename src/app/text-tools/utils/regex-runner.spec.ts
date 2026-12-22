import { TestBed } from '@angular/core/testing';
import { RegexRunner } from './regex-runner';

describe('RegexRunner', () => {
  const request = (pattern: string, text: string) => ({ pattern, flags: 'g', text, replacement: null });
  let runner: RegexRunner;

  beforeEach(() => {
    runner = TestBed.inject(RegexRunner);
  });

  it('returns matches from the worker', async () => {
    const response = await runner.run(request('\\d+', 'a1 b22'));
    expect(response?.ok).toBeTrue();
    expect(response?.ok && response.matches.map(match => match.text)).toEqual(['1', '22']);
  });

  it('returns a syntax error without throwing', async () => {
    const response = await runner.run(request('(', 'a'));
    expect(response).toEqual(jasmine.objectContaining({ ok: false, kind: 'syntax' }));
  });

  it('resolves an older run with null when a newer one starts', async () => {
    const first = runner.run(request('a', 'a'));
    const second = runner.run(request('b', 'b'));
    expect(await first).toBeNull();
    expect((await second)?.ok).toBeTrue();
  });

  it('stops a pattern with runaway backtracking and reports a timeout', async () => {
    const response = await runner.run(request('(a+)+$', `${'a'.repeat(40)}b`));
    expect(response).toEqual({ ok: false, kind: 'timeout' });
    const next = await runner.run(request('a', 'a'));
    expect(next?.ok).toBeTrue();
  });
});
