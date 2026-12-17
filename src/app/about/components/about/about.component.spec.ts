import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { UiService } from '../../../shared/services/ui.service';
import { AboutComponent } from './about.component';

describe('AboutComponent', () => {
  let fixture: ComponentFixture<AboutComponent>;
  const host = () => fixture.nativeElement as HTMLElement;

  async function create(getChangeLog: () => unknown) {
    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [provideTranslateService(), { provide: UiService, useValue: { getChangeLog } }]
    }).compileComponents();
    fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders one entry per changelog item', async () => {
    await create(() => of([
      { logDate: '2018-10-15', header: { firstText: 'CHANGED', secondText: 'API' }, description: 'Moved data' }
    ]));
    const items = host().querySelectorAll('.changelog li');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Moved data');
  });

  it('shows a message when the changelog is empty', async () => {
    await create(() => of([]));
    expect(host().querySelector('.changelog .empty')).toBeTruthy();
  });

  it('shows an error state when the changelog fails to load', async () => {
    await create(() => throwError(() => new Error('boom')));
    expect(host().textContent).toContain('Could not load the changelog');
  });
});
