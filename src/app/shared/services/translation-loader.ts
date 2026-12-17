import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { TranslateLoader } from '@ngx-translate/core';
import { Observable } from 'rxjs';

@Injectable()
export class TranslationLoader extends TranslateLoader {
  constructor(private http: HttpClient) {
    super();
  }

  getTranslation(language: string): Observable<Record<string, any>> {
    const locale = language === 'en' ? language : 'en';
    return this.http.get<Record<string, any>>(`./assets/i18n/locale-${locale}.json`);
  }
}
