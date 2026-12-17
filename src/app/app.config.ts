import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig, inject, provideAppInitializer, provideZonelessChangeDetection
} from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { routes } from './app.routes';
import { Constants } from './shared/class/constants';
import { cachingInterceptor } from './shared/services/cache-interceptor';
import { TranslationLoader } from './shared/services/translation-loader';

function getInitialLanguage(): string {
  return localStorage.getItem('defaultLocale') || Constants.LOCALE_EN.NAME;
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideAnimations(),
    provideHttpClient(withInterceptors([cachingInterceptor])),
    provideTranslateService({ loader: provideTranslateLoader(TranslationLoader), lang: getInitialLanguage() }),
    provideAppInitializer(() => {
      inject(MatIconRegistry).addSvgIconSet(
        inject(DomSanitizer).bypassSecurityTrustResourceUrl('./assets/icons/mdi.svg')
      );
    })
  ]
};
