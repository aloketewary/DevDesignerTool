import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FlexModule } from '@angular/flex-layout/flex';
import { NgClass, NgIf } from '@angular/common';
import { ExtendedModule } from '@angular/flex-layout/extended';
import { LoaderComponent } from '../../../shared/components/loader/loader.component';

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-blog-posts',
    templateUrl: './blog-posts.component.html',
    styleUrls: ['./blog-posts.component.scss'],
    imports: [FlexModule, NgClass, ExtendedModule, NgIf, LoaderComponent]
})
export class BlogPostsComponent implements OnInit {
  isLoading = true;
  constructor() { }

  ngOnInit() {
  }

}
