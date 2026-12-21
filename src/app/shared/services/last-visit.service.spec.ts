import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LastVisitService } from './last-visit.service';

@Component({ template: '', standalone: true })
class BlankComponent { }

describe('LastVisitService', () => {
  let router: Router;
  let service: LastVisitService;

  beforeEach(() => {
    localStorage.removeItem('lastVisit');
    TestBed.configureTestingModule({
      providers: [provideRouter(['colors', 'fonts', 'about', 'icons', '']
        .map(path => ({ path, component: BlankComponent }))
        .concat([{ path: 'colors/inspector', component: BlankComponent }, { path: 'fonts/:id', component: BlankComponent }]))]
    });
    router = TestBed.inject(Router);
    service = TestBed.inject(LastVisitService);
  });
  afterEach(() => localStorage.removeItem('lastVisit'));

  it('remembers the last page with its query for each section', async () => {
    await router.navigateByUrl('/colors/inspector?c=9575cd');
    await router.navigateByUrl('/icons?q=amazon');
    await router.navigateByUrl('/colors/inspector?c=ff0000');
    expect(service.visits()).toEqual({ colors: '/colors/inspector?c=ff0000', icons: '/icons?q=amazon' });
    expect(service.paramsFor('colors')).toEqual({ c: 'ff0000' });
    expect(service.paramsFor('icons')).toEqual({ q: 'amazon' });
    expect(JSON.parse(localStorage.getItem('lastVisit')!)).toEqual(service.visits());
  });

  it('does not keep the dashboard or About', async () => {
    await router.navigateByUrl('/');
    await router.navigateByUrl('/about');
    expect(service.visits()).toEqual({});
  });

  it('builds a link to the last page, or to the section when there is none', async () => {
    expect(router.serializeUrl(service.treeFor('fonts'))).toBe('/fonts');
    await router.navigateByUrl('/fonts/roboto');
    expect(router.serializeUrl(service.treeFor('fonts'))).toBe('/fonts/roboto');
    expect(service.leafFor('fonts')).toBe('roboto');
    expect(service.leafFor('icons')).toBeNull();
    expect(service.paramsFor('icons')).toEqual({});
  });

  it('skips an oversized address', async () => {
    await router.navigateByUrl(`/icons?q=${'a'.repeat(700)}`);
    expect(service.visits()).toEqual({});
  });

  it('ignores a damaged saved value and drops entries that are not paths', () => {
    TestBed.resetTestingModule();
    localStorage.setItem('lastVisit', '{"icons":"/icons?q=a","fonts":"javascript:1","kit":4}');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(TestBed.inject(LastVisitService).visits()).toEqual({ icons: '/icons?q=a' });
    TestBed.resetTestingModule();
    localStorage.setItem('lastVisit', '[1,2]');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    expect(TestBed.inject(LastVisitService).visits()).toEqual({});
  });
});
