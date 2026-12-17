import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { MatTabNavPanel } from '@angular/material/tabs';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ConfigLoaderService } from '../../../config-loader.service';
import { SharedModule } from '../../modules/shared/shared.module';
import { StateManager } from '../../class/state-manager';
import { UiService } from '../../services/ui.service';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, SharedModule],
      declarations: [HeaderComponent],
      providers: [
        provideTranslateService(),
        { provide: ConfigLoaderService, useValue: { getConfigData: () => ({}) } },
        { provide: StateManager, useValue: { activeTab: null } },
        { provide: UiService, useValue: { getMainTabs: () => of([]), getLanguageData: () => of([]) } }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    component.tabPanel = { id: 'test-panel' } as MatTabNavPanel;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
