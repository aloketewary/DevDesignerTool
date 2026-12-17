import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { TermsComponent } from './terms.component';

describe('TermsComponent', () => {
  let fixture: ComponentFixture<TermsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TermsComponent],
      providers: [provideTaiga(), provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(TermsComponent);
    fixture.detectChanges();
  });

  it('shows the page heading and a way back to About', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent?.trim()).toBe('Terms of use');
    expect(host.querySelector('a[href="/about"]')).not.toBeNull();
  });
});
