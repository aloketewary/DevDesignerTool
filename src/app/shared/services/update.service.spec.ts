import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SwUpdate } from '@angular/service-worker';
import { of, Subject } from 'rxjs';
import { UpdateService } from './update.service';

describe('UpdateService', () => {
  function setup(enabled: boolean) {
    const versionUpdates = new Subject<unknown>();
    const open = jasmine.createSpy('open').and.returnValue({ onAction: () => of() });
    TestBed.configureTestingModule({
      providers: [
        { provide: SwUpdate, useValue: { isEnabled: enabled, versionUpdates } },
        { provide: MatSnackBar, useValue: { open } }
      ]
    });
    TestBed.inject(UpdateService).watch();
    return { versionUpdates, open };
  }

  it('offers a reload when a new version is ready', () => {
    const { versionUpdates, open } = setup(true);
    versionUpdates.next({ type: 'VERSION_DETECTED' });
    expect(open).not.toHaveBeenCalled();
    versionUpdates.next({ type: 'VERSION_READY' });
    expect(open).toHaveBeenCalledWith('A new version is available.', 'Reload', { duration: 0 });
  });

  it('does nothing when the service worker is disabled', () => {
    const { versionUpdates, open } = setup(false);
    versionUpdates.next({ type: 'VERSION_READY' });
    expect(open).not.toHaveBeenCalled();
  });
});
