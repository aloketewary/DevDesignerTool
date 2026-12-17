import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { TranslateLoader } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { Constants } from '../class/constants';

@Injectable()
export class TranslationLoader extends TranslateLoader {
  constructor(private http: HttpClient) {
    super();
  }

  getTranslation(language: string): Observable<Record<string, any>> {
    return this.http.get<Record<string, any>>(`${Constants.LOCALE_EN.URL}${language}.json`);
  }
}
