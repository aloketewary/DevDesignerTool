import { Injectable } from '@angular/core';
import appConfig from '../assets/config/app_config.json';
import { Config } from './models/config';

@Injectable({
  providedIn: 'root'
})
export class ConfigLoaderService {
  private readonly config: Config = appConfig as Config;

  public getConfigData(): Config {
    return this.config;
  }
}
