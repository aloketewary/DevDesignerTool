import { TestBed } from '@angular/core/testing';
import { BlogPostsComponent } from './blog-posts.component';

describe('BlogPostsComponent', () => {
  it('explains that templates are not available yet', async () => {
    await TestBed.configureTestingModule({ imports: [BlogPostsComponent] }).compileComponents();
    const fixture = TestBed.createComponent(BlogPostsComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Templates are not available yet');
  });
});
