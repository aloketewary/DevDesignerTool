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

  it('shows the page heading and a way back to About', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent?.trim()).toBe('Privacy policy');
    expect(host.querySelector('a[href="/about"]')).not.toBeNull();
  });
});
