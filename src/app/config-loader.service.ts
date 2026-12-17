import { Injectable } from '@angular/core';
import { Config } from './models/config';

@Injectable({
  providedIn: 'root'
})
export class ConfigLoaderService {
  private config: Config = {
    PROJECT_NAME: 'Dev Designer Tool',
    MAIN_TABS_URL: './assets/config/main_tabs.json',
    ICONS_DATA_URL: './assets/config/icon_data.json',
    COLORS_DATA_URL: './assets/config/color_data.json',
    ICONS_LIST_URL: './assets/config/icons_list.json',
    ICONS_NAME_MATERIAL: 'material',
    ICONS_NAME_MDI: 'mdi',
    ICONS_NAME_FA: 'fa',
    FA_ICONS_DATA_URL: './assets/config/font_awesome_icon_data.json',
    ABOUT_DATA_URL: './assets/config/about_data.json',
    FONTS_DATA_URL: './assets/config/fonts_data.json'
  };

  public getConfigData(): Config {
    return this.config;
  }

  load(): Promise<void> {
    return Promise.resolve();
  }
}
