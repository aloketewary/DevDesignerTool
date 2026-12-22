import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { LOADING_DELAY_MS, LoadingService } from './loading.service';

describe('LoadingService', () => {
  let service: LoadingService;
  const settle = async (ms = 0): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, ms));
    TestBed.tick();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'a', children: [] }])] });
    service = TestBed.inject(LoadingService);
  });

  it('stays hidden for quick work and shows after the delay', async () => {
    service.begin();
    TestBed.tick();
    expect(service.busy()).toBeTrue();
    expect(service.visible()).toBeFalse();
    await settle(LOADING_DELAY_MS + 60);
    expect(service.visible()).toBeTrue();
    service.end();
    await settle();
    expect(service.visible()).toBeFalse();
  });

  it('never shows when the work ends inside the delay', async () => {
    service.begin();
    TestBed.tick();
    service.end();
    await settle(LOADING_DELAY_MS + 60);
    expect(service.visible()).toBeFalse();
  });

  it('waits for every pending request', async () => {
    service.begin();
    service.begin();
    service.end();
    TestBed.tick();
    expect(service.busy()).toBeTrue();
    service.end();
    service.end();
    TestBed.tick();
    expect(service.busy()).toBeFalse();
  });

  it('is busy during a navigation', async () => {
    const router = TestBed.inject(Router);
    const done = router.navigateByUrl('/a');
    expect(service.busy()).toBeTrue();
    await done;
    expect(service.busy()).toBeFalse();
  });
});
