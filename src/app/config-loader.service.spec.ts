import { TestBed } from '@angular/core/testing';
import { ConfigLoaderService } from './config-loader.service';

describe('ConfigLoaderService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ConfigLoaderService]
    });
  });

  it('provides packaged app configuration with local data paths', () => {
    const config = TestBed.inject(ConfigLoaderService).getConfigData();

    expect(config['PROJECT_NAME']).toBe('Dev Designer Tool');
    expect(config['MAIN_TABS_URL']).toBe('./assets/config/main_tabs.json');
    expect(config['FONTS_DATA_URL']).toBe('./assets/config/fonts_data.json');
    expect(Object.values(config).some(value => value.startsWith('http'))).toBe(false);
  });
});
