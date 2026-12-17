import { ChangeDetectionStrategy, Component } from '@angular/core';
import { StateMessageComponent } from '../../../shared/components/state-message/state-message.component';

/** Placeholder until the templates feature exists. The tab is hidden in main_tabs.json. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-blog-posts',
  template: `
    <div class="inner-content">
      <h1 class="visually-hidden">Templates</h1>
      <app-state-message heading="Templates are not available yet" description="This section is still being built." />
    </div>
  `,
  imports: [StateMessageComponent]
})
export class BlogPostsComponent {}
