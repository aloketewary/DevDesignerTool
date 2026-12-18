import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { TuiNotificationService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { of, Subject } from 'rxjs';
import { UpdatePromptComponent } from '../components/update-prompt/update-prompt.component';
import { UpdateService } from './update.service';

describe('UpdateService', () => {
  function setup(enabled: boolean) {
    const versionUpdates = new Subject<unknown>();
    const open = jasmine.createSpy('open').and.returnValue(of(undefined));

    TestBed.configureTestingModule({
      providers: [
        { provide: SwUpdate, useValue: { isEnabled: enabled, versionUpdates } },
        { provide: TuiNotificationService, useValue: { open } }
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
    expect(open).toHaveBeenCalledTimes(1);
    const [content, options] = open.calls.mostRecent().args;
    expect((content as PolymorpheusComponent<unknown>).component).toBe(UpdatePromptComponent);
    expect(options).toEqual(jasmine.objectContaining({ autoClose: 0, closable: true }));
  });

  it('does nothing when the service worker is disabled', () => {
    const { versionUpdates, open } = setup(false);

    versionUpdates.next({ type: 'VERSION_READY' });
    expect(open).not.toHaveBeenCalled();
  });
});
