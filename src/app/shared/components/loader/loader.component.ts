import { LoaderType } from './../../model/loader-type.enum';
import { ChangeDetectionStrategy, Component, Input, OnInit, ViewEncapsulation } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-loader',
    templateUrl: './loader.component.html',
    styleUrls: ['./loader.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: [NgIf]
})
export class LoaderComponent implements OnInit {

  @Input() loaderType: LoaderType;
  constructor() { }

  ngOnInit() {
  }
}
