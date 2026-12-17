import { TestBed, inject } from '@angular/core/testing';

import { ConfigLoaderService } from './config-loader.service';

describe('ConfigLoaderService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ConfigLoaderService]
    });
  });

  it('loads packaged app configuration without a network request', inject([ConfigLoaderService], async (service: ConfigLoaderService) => {
    await service.load();
    const config = service.getConfigData();
    expect(config['PROJECT_NAME']).toBe('Dev Designer Tool');
    expect(config['MAIN_TABS_URL']).toBe('./assets/config/main_tabs.json');
    expect(config['FONTS_DATA_URL']).toBe('./assets/config/fonts_data.json');
    expect(JSON.stringify(config)).not.toContain('http');
  }));
});
