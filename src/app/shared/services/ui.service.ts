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
import { AppStats } from '../model/app-stats';
import { IconSearchIndex } from '../../search/search.model';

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
    return this.http.get<{ categories: IconData[] }>(url).pipe(
      map((icon: { categories: IconData[] }) => icon.categories),
      catchError(this.handleError)
    );
  }
  public getAppStats(): Observable<AppStats> {
    return this.http.get<AppStats>(this.config['APP_STATS_URL']).pipe(catchError(this.handleError));
  }
  public getMainTabs(): Observable<MainTabs[]> {
    return this.http.get<MainTabs[]>(this.config['MAIN_TABS_URL']).pipe(catchError(this.handleError));
  }
  public getIconsList(): Observable<IconsList[]> {
    return this.http.get<IconsList[]>(this.config['ICONS_LIST_URL']).pipe(catchError(this.handleError));
  }
  downloadIcon(iconName: string): Observable<Blob> {
    // Pinned release of the official Material Icons SVG package.
    const endpoint = `https://cdn.jsdelivr.net/npm/@material-design-icons/svg@0.14.13/filled/${encodeURIComponent(iconName)}.svg`;
    return this.http.get(endpoint, { responseType: 'blob' });
  }
  public getIconSearchIndex(): Observable<IconSearchIndex> {
    return this.http.get<IconSearchIndex>(this.config['ICON_SEARCH_INDEX_URL']).pipe(catchError(this.handleError));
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
  public getPaletteData(): Observable<ColorsModel[]> {
    return this.http.get<ColorsModel[]>(this.config['PALETTE_DATA_URL']).pipe(catchError(this.handleError));
  }
  public getLanguageData(): Observable<LanguageDataModel[]> {
    return of([]);
  }
  public getPopupColorsData(): Observable<PopColorsModel[]> {
    return of([]);
  }
  public handleError(error: HttpErrorResponse) {
    console.error(`Request failed (${error.status}) for ${error.url}`);
    return throwError(() => new Error('Something went wrong while loading data. Please try again.'));
  }
}
