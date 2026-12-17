
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { AboutModel } from '../../model/about.model';
import { DatePipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-about',
    templateUrl: './about.component.html',
    styleUrls: ['./about.component.scss'],
    imports: [DatePipe, TranslatePipe]
})
export class AboutComponent implements OnInit {
  private activeRoute = inject(ActivatedRoute);

  changlogList: Array<AboutModel>;

  ngOnInit() {
    this.changlogList = this.activeRoute.snapshot.data.about;
  }

}
