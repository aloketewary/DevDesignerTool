import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { AboutComponent } from './about.component';

describe('AboutComponent', () => {
  let fixture: ComponentFixture<AboutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [provideTranslateService()]
    }).compileComponents();
    fixture = TestBed.createComponent(AboutComponent);
  });

  it('renders one entry per changelog item', () => {
    fixture.componentRef.setInput('about', [
      { logDate: '2018-10-15', header: { firstText: 'CHANGED', secondText: 'API' }, description: 'Moved data' }
    ]);
    fixture.detectChanges();
    const items = (fixture.nativeElement as HTMLElement).querySelectorAll('.changelog li');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Moved data');
  });

  it('renders no entries by default', () => {
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.changelog li').length).toBe(0);
  });
});
