import { TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { UtilService } from '../../services/util.service';
import { CopyRowsComponent } from './copy-rows.component';

describe('CopyRowsComponent', () => {
  it('copies the value of the activated row and shows a check', async () => {
    const copyMessage = jasmine.createSpy('copyMessage');
    await TestBed.configureTestingModule({
      imports: [CopyRowsComponent, MatIconTestingModule],
      providers: [provideTranslateService(), { provide: UtilService, useValue: { copyMessage } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(CopyRowsComponent);
    fixture.componentRef.setInput('rows', [{ label: 'HEX', value: '#FFFFFF' }, { label: 'RGB', value: 'rgb(255, 255, 255)' }]);
    fixture.detectChanges();
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button.copy-row');
    expect(buttons.length).toBe(2);
    buttons[1].click();
    fixture.detectChanges();
    expect(copyMessage).toHaveBeenCalledWith('rgb(255, 255, 255)');
    expect(buttons[1].querySelector('mat-icon')?.textContent).toContain('check');
  });
});
