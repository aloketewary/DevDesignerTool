import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { POLYMORPHEUS_CONTEXT } from '@taiga-ui/polymorpheus';
import { of } from 'rxjs';
import { ConfigLoaderService } from '../../../config-loader.service';
import { UiService } from '../../services/ui.service';
import { ColorPopupsComponent } from './color-popups.component';

describe('ColorPopupsComponent', () => {
  let component: ColorPopupsComponent;
  let fixture: ComponentFixture<ColorPopupsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ColorPopupsComponent],
      providers: [
        provideTranslateService(),
        { provide: POLYMORPHEUS_CONTEXT, useValue: { data: true, completeWith: () => undefined } },
        { provide: ConfigLoaderService, useValue: { getConfigData: () => ({}) } },
        { provide: UiService, useValue: { getPopupColorsData: () => of([]) } }
      ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ColorPopupsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
