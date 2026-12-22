import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { LOADING_DELAY_MS, LoadingService } from '../../services/loading.service';
import { LoadingBarComponent } from './loading-bar.component';

describe('LoadingBarComponent', () => {
  it('shows a labelled progress bar only after the delay', async () => {
    await TestBed.configureTestingModule({ imports: [LoadingBarComponent], providers: [provideRouter([]), provideTranslateService()] }).compileComponents();
    const fixture = TestBed.createComponent(LoadingBarComponent);
    const service = TestBed.inject(LoadingService);
    const host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
    service.begin();
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve, LOADING_DELAY_MS + 60));
    fixture.detectChanges();
    expect(host.querySelector('[role="progressbar"]')!.getAttribute('aria-label')).toBe('APP.LOADING');
    service.end();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
  });
});
