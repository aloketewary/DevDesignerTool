
import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { AboutModel } from '../../model/about.model';
import { NgFor, DatePipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-about',
    templateUrl: './about.component.html',
    styleUrls: ['./about.component.scss'],
    imports: [NgFor, DatePipe, TranslatePipe]
})
export class AboutComponent implements OnInit {
  changlogList: Array<AboutModel>;
  constructor(
    private activeRoute: ActivatedRoute
  ) { }

  ngOnInit() {
    this.changlogList = this.activeRoute.snapshot.data.about;
  }

}
