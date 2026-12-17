import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { SharedModule } from '../../../shared/modules/shared/shared.module';
import { UiService } from '../../../shared/services/ui.service';
import { UtilService } from '../../../shared/services/util.service';
import { ColorsComponent } from './colors.component';

describe('ColorsComponent', () => {
  let component: ColorsComponent;
  let fixture: ComponentFixture<ColorsComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SharedModule],
      declarations: [ColorsComponent],
      providers: [
        provideTranslateService(),
        { provide: UiService, useValue: { getColorsData: () => of([]) } },
        { provide: UtilService, useValue: {} }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ColorsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
