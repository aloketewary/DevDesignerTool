import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageNotFoundComponent } from './page-not-found.component';

describe('PageNotFoundComponent', () => {
  it('explains the problem and links back to the app', async () => {
    await TestBed.configureTestingModule({ imports: [PageNotFoundComponent], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(PageNotFoundComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Page not found');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/icons');
  });
});
