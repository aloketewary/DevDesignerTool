import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MatTabNavPanel } from '@angular/material/tabs';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ConfigLoaderService } from '../../../config-loader.service';
import { StateManager } from '../../class/state-manager';
import { UiService } from '../../services/ui.service';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
    imports: [HeaderComponent],
    providers: [
        provideRouter([]),
        provideNoopAnimations(),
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
