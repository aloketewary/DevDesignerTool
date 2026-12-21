import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UiService } from './ui.service';
import { IconData } from '../../icons/models/icon-data';
import packagedFonts from '../../../assets/config/fonts_data.json';

describe('UiService', () => {
  let service: UiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [UiService]
    });
    service = TestBed.inject(UiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('reads app datasets from packaged asset paths', () => {
    service.getMainTabs().subscribe();
    httpMock.expectOne('./assets/config/main_tabs.json').flush([]);

    service.getIconsList().subscribe();
    httpMock.expectOne('./assets/config/icons_list.json').flush([]);

    const categories: IconData[] = [{ name: 'action', key: 'action', icons: [] }];
    service.getIconsData('./assets/config/icon_data.json').subscribe(data => {
      expect(data).toEqual(categories);
    });
    httpMock.expectOne('./assets/config/icon_data.json').flush({ categories });

    service.getIconsData('./assets/config/font_awesome_icon_data.json').subscribe();
    httpMock.expectOne('./assets/config/font_awesome_icon_data.json').flush({ categories: [] });

    const fonts = [{ family: 'ABeeZee', category: 'sans-serif', files: { regular: 'font.ttf' } }];
    service.getFontsData().subscribe(data => {
      expect(data[0].files.regular).toBe('font.ttf');
    });
    httpMock.expectOne('./assets/config/fonts_data.json').flush(fonts);

    service.getChangeLog().subscribe();
    httpMock.expectOne('./assets/config/about_data.json').flush([]);

    service.getColorsData().subscribe();
    httpMock.expectOne('./assets/config/color_data.json').flush([]);
  });

  it('uses the font catalog shape consumed by FontComponent', () => {
    const abeezee = packagedFonts.find(font => font.family === 'ABeeZee');
    expect(abeezee?.files.regular).toBeTruthy();
    expect(packagedFonts.every(font => font.files.regular.startsWith('https://'))).toBeTrue();
    expect(new Set(packagedFonts.map(font => font.source))).toEqual(new Set(['google', 'fontsource', 'fontshare']));
  });

  it('returns empty lists for datasets unavailable in the repository', () => {
    service.getLanguageData().subscribe(data => expect(data).toEqual([]));
    service.getPopupColorsData().subscribe(data => expect(data).toEqual([]));
    httpMock.expectNone(() => true);
  });
});
