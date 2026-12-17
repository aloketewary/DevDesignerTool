import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FlexModule } from '@angular/flex-layout/flex';

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-page-not-found',
    templateUrl: './page-not-found.component.html',
    styleUrls: ['./page-not-found.component.scss'],
    imports: [FlexModule]
})
export class PageNotFoundComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
