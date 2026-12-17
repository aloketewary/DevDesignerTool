import { provideTaiga } from "@taiga-ui/core";
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig, inject, isDevMode, provideAppInitializer, provideZonelessChangeDetection
} from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { provideRouter, TitleStrategy, withViewTransitions } from '@angular/router';
import { provideTranslateLoader, provideTranslateService, TranslateService } from '@ngx-translate/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { routes } from './app.routes';
import { Constants } from './shared/class/constants';
import { AppTitleStrategy } from './shared/services/app-title-strategy';
import { cachingInterceptor } from './shared/services/cache-interceptor';
import { TranslationLoader } from './shared/services/translation-loader';
import { UpdateService } from './shared/services/update.service';

function getInitialLanguage(): string {
  return localStorage.getItem('defaultLocale') || Constants.LOCALE_EN.NAME;
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withViewTransitions()),
    { provide: TitleStrategy, useExisting: AppTitleStrategy },
    provideHttpClient(withInterceptors([cachingInterceptor])),
    provideTranslateService({ loader: provideTranslateLoader(TranslationLoader), lang: getInitialLanguage() }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    }),
    // Load the active language before the first render so raw keys like APP.NAME never flash.
    provideAppInitializer(() =>
      firstValueFrom(inject(TranslateService).use(getInitialLanguage()).pipe(catchError(() => of(null))))
    ),
    provideAppInitializer(() => {
      inject(UpdateService).watch();
    }),
    provideAppInitializer(() => {
      inject(MatIconRegistry).addSvgIconSet(
        inject(DomSanitizer).bypassSecurityTrustResourceUrl('./assets/icons/mdi.svg')
      );
    }),
        provideTaiga()
    ]
};
