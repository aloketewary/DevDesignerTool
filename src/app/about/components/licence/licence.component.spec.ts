import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { LicenceComponent } from './licence.component';

describe('LicenceComponent', () => {
  let fixture: ComponentFixture<LicenceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LicenceComponent],
      providers: [provideTaiga(), provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(LicenceComponent);
    fixture.detectChanges();
  });

  it('shows the page heading and a way back to About', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent?.trim()).toBe('Licences');
    expect(host.querySelector('a[href="/about"]')).not.toBeNull();
  });
});
