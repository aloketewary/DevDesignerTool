
import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { AboutModel } from '../../model/about.model';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
  selector: 'app-about',
  templateUrl: './about.component.html',
  styleUrls: ['./about.component.scss']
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
