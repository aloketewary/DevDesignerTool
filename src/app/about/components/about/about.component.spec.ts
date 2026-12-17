import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTaiga } from '@taiga-ui/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { AboutComponent } from './about.component';
describe('AboutComponent', () => {
  let fixture: ComponentFixture<AboutComponent>;
  const host = () => fixture.nativeElement as HTMLElement;
  async function create(getChangeLog: () => unknown) {
    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [provideTaiga(), provideRouter([]), provideTranslateService(), { provide: UiService, useValue: { getChangeLog } }]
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

  it('renders one entry per changelog item', async () => {
    await create(() => of([
      { logDate: '2018-10-15', header: { firstText: 'CHANGED', secondText: 'API' }, description: 'Moved data' }
    ]));
    const items = host().querySelectorAll('.changelog li');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Moved data');
    expect(items[0].querySelector('time')?.getAttribute('datetime')).toBe('2018-10-15');
  });
  it('shows the empty state when the changelog has no entries', async () => {
    await create(() => of([]));
    expect(host().querySelector('.changelog')).toBeNull();
    expect(host().textContent).toContain('ABOUT.CHANGELOG.EMPTY.HEADING');
  });
  it('shows an error state with a retry action when the changelog fails to load', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().textContent).toContain('ABOUT.CHANGELOG.ERROR.HEADING');
    expect(host().querySelector('button')?.textContent).toContain('ABOUT.CHANGELOG.ERROR.RETRY');
  });
  it('labels the heart for screen readers', async () => {
    await create(() => of([]));
    expect(host().querySelector('.heart')?.getAttribute('aria-label')).toBe('ABOUT.HEART_LABEL');
  });
});
