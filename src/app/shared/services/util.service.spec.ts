import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideTranslateService } from '@ngx-translate/core';
import { UtilService } from './util.service';

describe('UtilService', () => {
  let service: UtilService;
  let snackBar: jasmine.SpyObj<MatSnackBar>;

  beforeEach(() => {
    snackBar = jasmine.createSpyObj('MatSnackBar', ['open']);
    TestBed.configureTestingModule({
      providers: [provideTranslateService(), { provide: MatSnackBar, useValue: snackBar }]
    });
    service = TestBed.inject(UtilService);
  });

  it('copies with the async clipboard API and shows a snackbar', async () => {
    const writeText = jasmine.createSpy('writeText').and.returnValue(Promise.resolve());
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);
    service.copyMessage('#FFFFFF');
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith('#FFFFFF');
    expect(snackBar.open).toHaveBeenCalled();
  });

  it('falls back to execCommand when the clipboard API rejects', async () => {
    const writeText = jasmine.createSpy('writeText').and.returnValue(Promise.reject(new Error('denied')));
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText } as unknown as Clipboard);
    const exec = spyOn(document, 'execCommand').and.returnValue(true);
    service.copyMessage('abc');
    await new Promise(r => setTimeout(r));
    expect(exec).toHaveBeenCalledWith('copy');
    expect(snackBar.open).toHaveBeenCalled();
  });
});
