import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { provideTranslateService } from '@ngx-translate/core';
import { ConfigLoaderService } from '../../../config-loader.service';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { IconBottomSheetComponent } from './icon-bottom-sheet.component';

describe('IconBottomSheetComponent', () => {
  let fixture: ComponentFixture<IconBottomSheetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IconBottomSheetComponent],
      providers: [
        provideTranslateService(),
        { provide: MAT_BOTTOM_SHEET_DATA, useValue: { icon: { ligature: 'home' }, listFor: { for: 'material' } } },
        { provide: ConfigLoaderService, useValue: { getConfigData: () => ({ ICONS_NAME_FA: 'fa' }) } },
        { provide: UiService, useValue: {} },
        { provide: UtilService, useValue: { copyMessage: () => undefined } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(IconBottomSheetComponent);
    fixture.detectChanges();
  });

  it('shows the copyable snippets for the selected icon', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('<i class="material-icons">home</i>');
    expect(text).toContain('Only icon name');
  });
});
