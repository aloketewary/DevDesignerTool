import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslationLoader } from './translation-loader';

describe('TranslationLoader', () => {
  let loader: TranslationLoader;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [TranslationLoader]
    });
    loader = TestBed.inject(TranslationLoader);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('loads packaged English when no local translation exists', () => {
    const expectedTranslation = {
      ABOUT: {
        CHANGELOG: { CAPTION: 'Changelog' },
        SUBTITLE: { TEXT: 'Created to help faster development in apps...' }
      }
    };

    loader.getTranslation('hi').subscribe(translation => {
      expect(translation).toEqual(expectedTranslation);
    });
    httpMock.expectOne('./assets/i18n/locale-en.json').flush(expectedTranslation);
  });
});
