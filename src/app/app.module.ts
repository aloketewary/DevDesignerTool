import { OverlayContainer } from '@angular/cdk/overlay';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { APP_INITIALIZER, NgModule } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { MatIconRegistry } from '@angular/material/icon';
import {
  BrowserModule, DomSanitizer
} from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { ConfigLoaderService } from './config-loader.service';
import { Constants } from './shared/class/constants';
import { ColorPopupsComponent } from './shared/components/color-popups/color-popups.component';
import { HeaderComponent } from './shared/components/header/header.component';
import { PageNotFoundComponent } from './shared/components/page-not-found/page-not-found.component';
import { SharedModule } from './shared/modules/shared/shared.module';
import { CachingInterceptor } from './shared/services/cache-interceptor';
import { TranslationLoader } from './shared/services/translation-loader';

export function configProviderFactory(provider: ConfigLoaderService) {
  return () => provider.load();
}

function getInitialLanguage(): string {
  return localStorage.getItem('defaultLocale') || Constants.LOCALE_EN.NAME;
}

@NgModule({
  declarations: [
    AppComponent,
    HeaderComponent,
    PageNotFoundComponent,
    ColorPopupsComponent,
  ],
  imports: [
    BrowserModule,
    BrowserAnimationsModule,
    HttpClientModule,
    SharedModule,
    AppRoutingModule,
  ],
  providers: [
    { provide: APP_INITIALIZER, useFactory: configProviderFactory, deps: [ConfigLoaderService], multi: true },
    { provide: HTTP_INTERCEPTORS, useClass: CachingInterceptor, multi: true },
    provideTranslateService({ loader: TranslationLoader, lang: getInitialLanguage() })
  ],
  bootstrap: [AppComponent]
})
export class AppModule {
  constructor(
    private overlayContainer: OverlayContainer,
    matIconRegistry: MatIconRegistry,
    domSanitizer: DomSanitizer
  ) {
    // this.overlayContainer.getContainerElement().classList.add('devdesign-dark-theme');
    matIconRegistry.addSvgIconSet(domSanitizer.bypassSecurityTrustResourceUrl('./assets/icons/mdi.svg'));
  }
}
