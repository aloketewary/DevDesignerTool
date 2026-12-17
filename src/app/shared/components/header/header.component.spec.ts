import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { MatTabNavPanel } from '@angular/material/tabs';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UiService } from '../../services/ui.service';
import { HeaderComponent } from './header.component';

@Component({ template: '', standalone: true })
class BlankComponent { }

const tabs = [
  { content: 'ICONS', href: 'icons', label: 'MAIN.TABS.ICON' },
  { content: 'COLORS', href: 'colors', label: 'MAIN.TABS.COLOR' }
];

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent, MatIconTestingModule],
      providers: [
        provideRouter([{ path: 'icons', component: BlankComponent }, { path: 'colors', component: BlankComponent }]),
        provideNoopAnimations(),
        provideTranslateService(),
        { provide: UiService, useValue: { getMainTabs: () => of(tabs), getLanguageData: () => of([]) } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(HeaderComponent);
    fixture.componentRef.setInput('tabPanel', { id: 'test-panel' } as MatTabNavPanel);
    fixture.detectChanges();
  });

  it('renders a link per tab', () => {
    expect(fixture.nativeElement.querySelectorAll('a[mat-tab-link]').length).toBe(2);
  });

  it('marks the tab that matches the current URL as active', async () => {
    await TestBed.inject(Router).navigateByUrl('/colors');
    fixture.detectChanges();
    expect(fixture.componentInstance.activeTab()?.href).toBe('colors');
  });

  it('hides the language button when there is only one language', () => {
    expect(fixture.nativeElement.querySelector('button[aria-label="APP.HEADER.TRANSLATE"]')).toBeNull();
  });
});
