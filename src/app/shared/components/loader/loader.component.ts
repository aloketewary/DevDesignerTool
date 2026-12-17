import { LoaderType } from './../../model/loader-type.enum';
import { ChangeDetectionStrategy, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';


@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    selector: 'app-loader',
    templateUrl: './loader.component.html',
    styleUrls: ['./loader.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: []
})
export class LoaderComponent implements OnInit {

  @Input() loaderType: LoaderType;
  constructor() { }

  ngOnInit() {
  }
}
