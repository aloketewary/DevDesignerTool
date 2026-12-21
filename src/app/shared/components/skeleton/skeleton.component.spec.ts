import { TestBed } from '@angular/core/testing';
import { SkeletonComponent } from './skeleton.component';

describe('SkeletonComponent', () => {
  it('renders the requested number of placeholders and a status label', async () => {
    await TestBed.configureTestingModule({ imports: [SkeletonComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SkeletonComponent);
    fixture.componentRef.setInput('count', 5);
    fixture.componentRef.setInput('label', 'Loading fonts');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.bone').length).toBe(5);
    expect(el.getAttribute('role')).toBe('status');
    expect(el.getAttribute('aria-label')).toBe('Loading fonts');
  });

  it('exposes a class per variant, including the result-card shape', async () => {
    await TestBed.configureTestingModule({ imports: [SkeletonComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SkeletonComponent);
    fixture.componentRef.setInput('variant', 'cards');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).classList).toContain('skeleton-cards');
  });
});
