import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { PrivacyComponent } from './privacy.component';

describe('PrivacyComponent', () => {
  let fixture: ComponentFixture<PrivacyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrivacyComponent],
      providers: [provideTaiga(), provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(PrivacyComponent);
    fixture.detectChanges();
  });

  it('lists the pinned and recent tools among the data kept in the browser', () => {
    const items = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('li'), item => item.textContent?.trim() ?? '');
    expect(items.some(text => text.startsWith('Tools you pin with the star') && text.includes('never what you typed'))).toBeTrue();
    expect(items).toContain('Sections you pin on the dashboard');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('handed to that tool in memory only');
    expect((fixture.nativeElement as HTMLElement).querySelector('time')?.getAttribute('datetime')).toBe('2026-12-23');
  });

  it('shows the page heading and a way back to About', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent?.trim()).toBe('Privacy policy');
    expect(host.querySelector('a[href="/about"]')).not.toBeNull();
  });
});
