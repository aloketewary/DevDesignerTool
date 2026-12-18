import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { TuiNotificationService } from '@taiga-ui/core';
import { of } from 'rxjs';
import { UtilService } from './util.service';

describe('UtilService', () => {
  let service: UtilService;
  let open: jasmine.Spy;

  beforeEach(() => {
    open = jasmine.createSpy('open').and.returnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [provideTranslateService(), { provide: TuiNotificationService, useValue: { open } }]
    });
    service = TestBed.inject(UtilService);
  });

  it('copies with the async clipboard API and shows a notification', async () => {
    const writeText = jasmine.createSpy('writeText').and.returnValue(Promise.resolve());
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);

    service.copyMessage('#FFFFFF');
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith('#FFFFFF');
    expect(open).toHaveBeenCalled();
  });

  it('falls back to execCommand when the clipboard API rejects', async () => {
    const writeText = jasmine.createSpy('writeText').and.returnValue(Promise.reject(new Error('denied')));
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);
    const exec = spyOn(document, 'execCommand').and.returnValue(true);

    service.copyMessage('abc');
    await new Promise(r => setTimeout(r));

    expect(exec).toHaveBeenCalledWith('copy');
    expect(open).toHaveBeenCalled();
  });
});
