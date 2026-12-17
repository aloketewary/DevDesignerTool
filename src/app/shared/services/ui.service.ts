import { PopColorsModel } from './../../palletes/model/popup-color.model';
import { LanguageDataModel } from './../model/language.model';
import { ColorsModel } from './../../colors/models/colors.model';
import { AboutModel } from './../../about/model/about.model';
import { FontsData } from './../../fonts/models/fonts-data';
import { IconsList } from './../../icons/models/icon-data';
import { IconData } from '../../icons/models/icon-data';
import { ConfigLoaderService } from './../../config-loader.service';
import { Config } from './../../models/config';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { MainTabs } from '../model/main-tabs';

@Injectable({
  providedIn: 'root'
})
export class UiService {
  private http = inject(HttpClient);

  darkModeState: BehaviorSubject<boolean>;
  config: Config;
  constructor() {
    const configLoader = inject(ConfigLoaderService);

    this.config = configLoader.getConfigData();
    this.darkModeState = new BehaviorSubject<boolean>(false);
  }
  public getIconsData(url: string): Observable<IconData[]> {
    return this.http.get<IconData[]>(url).pipe(
      map((icon: any) => icon.categories),
      catchError(this.handleError)
    );
  }
  public getMainTabs(): Observable<MainTabs[]> {
    return this.http.get<MainTabs[]>(this.config['MAIN_TABS_URL']).pipe(catchError(this.handleError));
  }
  public getIconsList(): Observable<IconsList[]> {
    return this.http.get<IconsList[]>(this.config['ICONS_LIST_URL']).pipe(catchError(this.handleError));
  }
  downloadIcon(iconName: string): Observable<Blob> {
    const download_endpoint = `https://material.io/tools/icons/static/icons/baseline-${iconName}-24px.svg`;
    return this.http.get(download_endpoint, { responseType: 'blob' });
  }
  public getFontsData(): Observable<FontsData[]> {
    return this.http.get<FontsData[]>(this.config['FONTS_DATA_URL']).pipe(catchError(this.handleError));
  }
  public getChangeLog(): Observable<AboutModel[]> {
    return this.http.get<AboutModel[]>(this.config['ABOUT_DATA_URL']).pipe(catchError(this.handleError));
  }
  public getColorsData(): Observable<ColorsModel[]> {
    return this.http.get<ColorsModel[]>(this.config['COLORS_DATA_URL']).pipe(catchError(this.handleError));
  }
  public getLanguageData(): Observable<LanguageDataModel[]> {
    return of([]);
  }
  public getPopupColorsData(): Observable<PopColorsModel[]> {
    return of([]);
  }
  public handleError(error: HttpErrorResponse) {
    if (error.error instanceof ErrorEvent) {
      console.error('An error occurred:', error.error.message);
    } else {
      console.error(`Backend returned code ${error.status}, body was: ${error.error}`);
    }
    return throwError('Something bad happened; please try again later.');
  }
}
