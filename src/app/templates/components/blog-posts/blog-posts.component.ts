import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { LoaderComponent } from '../../../shared/components/loader/loader.component';

@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-blog-posts',
    templateUrl: './blog-posts.component.html',
    styleUrls: ['./blog-posts.component.scss'],
    imports: [LoaderComponent]
})
export class BlogPostsComponent implements OnInit {
  isLoading = true;
  constructor() { }

  ngOnInit() {
  }

}
