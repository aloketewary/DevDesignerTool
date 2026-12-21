import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { AboutComponent } from './about.component';

const stats = {
  generatedFrom: [],
  version: '1.1.5',
  icons: { total: 30578, libraries: 14, listed: 14, sample: [] },
  fonts: { families: 2387, sample: [] },
  colors: { palettes: 19, swatches: [] }
};

/** `count` entries, newest first on 2026-12-28 and going back a day each, alternating FEATURE and FIX. */
function entries(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    logDate: new Date(2026, 11, 28 - index).toString(),
    header: { firstText: index % 2 ? 'FIX' : 'FEATURE', secondText: `Change ${index}` },
    description: `Text ${index}`
  }));
}

describe('AboutComponent', () => {
  let fixture: ComponentFixture<AboutComponent>;
  const host = () => fixture.nativeElement as HTMLElement;
  const items = () => host().querySelectorAll('.changelog li');
  const button = (text: string) => Array.from(host().querySelectorAll('button')).find(item => item.textContent?.includes(text));

  async function create(getChangeLog: () => unknown, getAppStats: () => unknown = () => of(stats)) {
    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [provideTaiga(), provideRouter([]), provideTranslateService(), { provide: UiService, useValue: { getChangeLog, getAppStats } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('links to the terms, privacy and licence pages', async () => {
    await create(() => of([]));
    const links = [...host().querySelectorAll('.legal-links a')].map(a => a.getAttribute('href'));
    expect(links).toEqual(['/about/terms', '/about/privacy', '/about/licence']);
  });

  it('links to the repository, its issues and the author on GitHub', async () => {
    await create(() => of([]));
    const hrefs = Array.from(host().querySelectorAll<HTMLAnchorElement>('.hero-links a'), a => a.getAttribute('href'));
    expect(hrefs).toEqual([
      'https://github.com/aloketewary/DevDesignerTool',
      'https://github.com/aloketewary/DevDesignerTool/issues',
      'https://github.com/aloketewary'
    ]);
    expect(host().querySelector<HTMLAnchorElement>('.hero-links a')!.rel).toContain('noopener');
  });

  it('shows the version and the numbers from the app stats', async () => {
    await create(() => of([]));
    expect(host().querySelector('.version')?.textContent).toContain('v1.1.5');
    const text = Array.from(host().querySelectorAll('.stat strong'), el => el.textContent?.trim());
    expect(text).toEqual(['30,578', '2,387', '19', '8']);
  });

  it('still works when the app stats cannot be loaded', async () => {
    await create(() => of(entries(1)), () => throwError(() => new Error('boom')));
    expect(host().querySelector('.stats')).toBeNull();
    expect(items().length).toBe(1);
  });

  it('lists every tool with a link to it', async () => {
    await create(() => of([]));
    const hrefs = Array.from(host().querySelectorAll<HTMLAnchorElement>('.tool'), a => a.getAttribute('href'));
    expect(hrefs).toEqual(['/icons', '/fonts', '/colors', '/palette', '/kit', '/prompt', '/json', '/text']);
  });

  it('renders an entry with its date, type, title and text', async () => {
    await create(() => of([
      { logDate: '2018-10-15', header: { firstText: 'CHANGED', secondText: 'API' }, description: 'Moved data' }
    ]));
    expect(items().length).toBe(1);
    expect(items()[0].textContent).toContain('Moved data');
    expect(items()[0].querySelector('time')?.getAttribute('datetime')).toBe('2018-10-15');
    expect(items()[0].querySelector('.tag')?.textContent?.trim()).toBe('CHANGED');
  });

  it('shows only the first page of a long changelog, newest first, and marks the latest', async () => {
    await create(() => of(entries(30)));
    expect(items().length).toBe(12);
    expect(items()[0].textContent).toContain('Change 0');
    expect(items()[0].querySelector('.latest')).toBeTruthy();
    expect(items()[1].querySelector('.latest')).toBeNull();
    expect(host().querySelector('.changelog-count')?.textContent).toContain('ABOUT.CHANGELOG.COUNT');
  });

  it('shows more entries on request and all of them at once', async () => {
    await create(() => of(entries(30)));
    button('ABOUT.CHANGELOG.MORE')!.click();
    fixture.detectChanges();
    expect(items().length).toBe(24);
    button('ABOUT.CHANGELOG.MORE')!.click();
    fixture.detectChanges();
    expect(items().length).toBe(30);
    expect(button('ABOUT.CHANGELOG.MORE')).toBeUndefined();
  });

  it('can show everything remaining with one click', async () => {
    await create(() => of(entries(60)));
    button('ABOUT.CHANGELOG.ALL_REMAINING')!.click();
    fixture.detectChanges();
    expect(items().length).toBe(60);
  });

  it('groups entries by month with a heading for each', async () => {
    await create(() => of([
      { logDate: new Date(2026, 11, 5).toString(), header: { firstText: 'FIX', secondText: 'A' }, description: 'a' },
      { logDate: new Date(2026, 10, 20).toString(), header: { firstText: 'FIX', secondText: 'B' }, description: 'b' }
    ]));
    const headings = Array.from(host().querySelectorAll('.month'), el => el.textContent?.replace(/\s+/g, ' ').trim());
    expect(headings).toEqual(['December 2026 1', 'November 2026 1']);
  });

  it('filters by type, starts over at the first page, and goes back to all', async () => {
    await create(() => of(entries(30)));
    button('ABOUT.CHANGELOG.MORE')!.click();
    fixture.detectChanges();
    expect(items().length).toBe(24);
    Array.from(host().querySelectorAll<HTMLButtonElement>('.type-filter button')).find(item => item.textContent?.includes('FIX'))!.click();
    fixture.detectChanges();
    expect(items().length).toBe(12);
    expect(Array.from(host().querySelectorAll('.tag'), el => el.textContent?.trim()).every(text => text === 'FIX')).toBeTrue();
    expect(host().querySelector('.latest')).toBeNull();
    (host().querySelector('.type-filter button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(items().length).toBe(12);
    expect(host().querySelector('.latest')).toBeTruthy();
  });

  it('shows the empty state when the changelog has no entries', async () => {
    await create(() => of([]));
    expect(host().querySelector('.changelog')).toBeNull();
    expect(host().querySelector('.type-filter')).toBeNull();
    expect(host().textContent).toContain('ABOUT.CHANGELOG.EMPTY.HEADING');
  });

  it('shows an error state with a retry action when the changelog fails to load', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().textContent).toContain('ABOUT.CHANGELOG.ERROR.HEADING');
    expect(host().querySelector('app-state-message button')?.textContent).toContain('ABOUT.CHANGELOG.ERROR.RETRY');
  });

  it('lists the known limits and the roadmap ideas, and invites suggestions on GitHub', async () => {
    await create(() => of([]));
    const lists = host().querySelectorAll('.outlook .points');
    expect(lists[0].querySelectorAll('li').length).toBe(8);
    expect(lists[1].querySelectorAll('li').length).toBe(3);
    expect(host().querySelector<HTMLAnchorElement>('.outlook a')?.getAttribute('href')).toBe('https://github.com/aloketewary/DevDesignerTool/issues');
  });

  it('links to the MIT license on GitHub', async () => {
    await create(() => of([]));
    const link = Array.from(host().querySelectorAll<HTMLAnchorElement>('.side a')).find(a => a.getAttribute('href')?.endsWith('/LICENSE'));
    expect(link?.getAttribute('href')).toBe('https://github.com/aloketewary/DevDesignerTool/blob/master/LICENSE');
    expect(link?.rel).toContain('noopener');
  });

  it('labels the heart for screen readers', async () => {
    await create(() => of([]));
    expect(host().querySelector('.heart')?.getAttribute('aria-label')).toBe('ABOUT.HEART_LABEL');
  });
});
