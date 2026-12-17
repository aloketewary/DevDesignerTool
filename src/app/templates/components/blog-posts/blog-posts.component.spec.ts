import { TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { BlogPostsComponent } from './blog-posts.component';

describe('BlogPostsComponent', () => {
  it('explains that templates are not available yet', async () => {
    await TestBed.configureTestingModule({ imports: [BlogPostsComponent, MatIconTestingModule] }).compileComponents();
    const fixture = TestBed.createComponent(BlogPostsComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Templates are not available yet');
  });
});
