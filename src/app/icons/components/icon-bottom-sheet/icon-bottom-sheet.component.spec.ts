import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { provideTranslateService } from '@ngx-translate/core';
import { ConfigLoaderService } from '../../../config-loader.service';
import { SharedModule } from '../../../shared/modules/shared/shared.module';
import { UiService } from '../../../shared/services/ui.service';
import { IconBottomSheetComponent } from './icon-bottom-sheet.component';

describe('IconBottomSheetComponent', () => {
  let component: IconBottomSheetComponent;
  let fixture: ComponentFixture<IconBottomSheetComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SharedModule],
      declarations: [IconBottomSheetComponent],
      providers: [
        provideTranslateService(),
        { provide: MatBottomSheetRef, useValue: { dismiss: () => {} } },
        { provide: MAT_BOTTOM_SHEET_DATA, useValue: { icon: {}, listFor: { for: '' } } },
        { provide: ConfigLoaderService, useValue: { getConfigData: () => ({}) } },
        { provide: UiService, useValue: {} }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(IconBottomSheetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
