import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ToolShortcutsService } from './tool-shortcuts.service';

@Component({ template: '' })
class BlankComponent { }

describe('ToolShortcutsService', () => {
  const setup = async (stored: Record<string, unknown> = {}) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(stored)) {
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    }
    await TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', component: BlankComponent }])] }).compileComponents();
    const router = TestBed.inject(Router);
    const service = TestBed.inject(ToolShortcutsService);
    return { router, service };
  };

  afterEach(() => localStorage.clear());

  it('records the tool pages that are opened, most recent first, once each', async () => {
    const { router, service } = await setup();
    for (const url of ['/text/jwt', '/json/format?x=1', '/icons', '/', '/text/jwt#top', '/devops/cidr']) {
      await router.navigateByUrl(url);
    }
    expect(service.recent()).toEqual(['/devops/cidr', '/text/jwt', '/json/format']);
    expect(JSON.parse(localStorage.getItem('recentTools')!)).toEqual(['/devops/cidr', '/text/jwt', '/json/format']);
  });

  it('keeps the eight most recent', async () => {
    const { router, service } = await setup();
    for (const id of ['separator', 'lines', 'base64', 'url', 'sql', 'uuid', 'hash', 'jwt', 'time', 'cron']) {
      await router.navigateByUrl(`/text/${id}`);
    }
    expect(service.recent().length).toBe(8);
    expect(service.recent()[0]).toBe('/text/cron');
    expect(service.recent()).not.toContain('/text/separator');
  });

  it('follows the current tool and clears it on other pages', async () => {
    const { router, service } = await setup();
    expect(service.currentTool()).toBeNull();
    await router.navigateByUrl('/frontend/shadow?a=1');
    expect(service.currentTool()).toBe('/frontend/shadow');
    await router.navigateByUrl('/fonts');
    expect(service.currentTool()).toBeNull();
  });

  it('records a tool reached through a redirect under its final address', async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'old', redirectTo: 'ai/tokens' }, { path: '**', component: BlankComponent }])],
    }).compileComponents();
    const service = TestBed.inject(ToolShortcutsService);
    await TestBed.inject(Router).navigateByUrl('/old');
    expect(service.recent()).toEqual(['/ai/tokens']);
  });

  it('pins and unpins in the order pinned, and stores the list', async () => {
    const { service } = await setup();
    service.toggle('/text/jwt');
    service.toggle('/devops/cidr');
    expect(service.favorites()).toEqual(['/text/jwt', '/devops/cidr']);
    expect(service.has('/text/jwt')).toBeTrue();
    expect(service.pinned().map(item => item.labelKey)).toEqual(['TEXT.TOOL.jwt', 'TEXT.TOOL.cidr']);
    service.toggle('/text/jwt');
    expect(service.favorites()).toEqual(['/devops/cidr']);
    expect(JSON.parse(localStorage.getItem('favoriteTools')!)).toEqual(['/devops/cidr']);
  });

  it('ignores a path that is not a tool page', async () => {
    const { service } = await setup();
    service.toggle('/icons');
    service.toggle('/text/nope');
    service.toggle('/text/jwt/extra');
    expect(service.favorites()).toEqual([]);
  });

  it('lists recent tools without the pinned ones', async () => {
    const { router, service } = await setup();
    await router.navigateByUrl('/text/jwt');
    await router.navigateByUrl('/json/format');
    service.toggle('/text/jwt');
    expect(service.recents().map(item => item.path)).toEqual(['/json/format']);
    expect(service.pinned().map(item => item.path)).toEqual(['/text/jwt']);
  });

  it('reads saved lists, dropping paths that are not tools, duplicates and other types', async () => {
    const { service } = await setup({
      favoriteTools: ['/text/jwt', '/text/jwt', '/gone/tool', 5, '/icons'],
      recentTools: ['/json/format', '/fonts', '/devops/http'],
    });
    expect(service.favorites()).toEqual(['/text/jwt']);
    expect(service.recent()).toEqual(['/json/format', '/devops/http']);
  });

  it('starts empty when storage holds something unreadable', async () => {
    const { service } = await setup({ favoriteTools: '{not json', recentTools: '{"a":1}' });
    expect(service.favorites()).toEqual([]);
    expect(service.recent()).toEqual([]);
  });

  it('still works for the session when storage cannot be written', async () => {
    const { service } = await setup();
    spyOn(Storage.prototype, 'setItem').and.throwError('full');
    service.toggle('/text/jwt');
    expect(service.favorites()).toEqual(['/text/jwt']);
  });
});
