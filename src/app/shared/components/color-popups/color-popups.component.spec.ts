import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ConfigLoaderService } from '../../../config-loader.service';
import { SharedModule } from '../../modules/shared/shared.module';
import { UiService } from '../../services/ui.service';
import { ColorPopupsComponent } from './color-popups.component';

describe('ColorPopupsComponent', () => {
  let component: ColorPopupsComponent;
  let fixture: ComponentFixture<ColorPopupsComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SharedModule],
      declarations: [ColorPopupsComponent],
      providers: [
        provideTranslateService(),
        { provide: MatDialogRef, useValue: { updateSize: () => {}, close: () => {} } },
        { provide: ConfigLoaderService, useValue: { getConfigData: () => ({}) } },
        { provide: UiService, useValue: { getPopupColorsData: () => of([]) } }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ColorPopupsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
