import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { UiService } from '../../shared/services/ui.service';
import { AboutModel } from '../model/about.model';

export const aboutResolver: ResolveFn<Array<AboutModel>> = () => inject(UiService).getChangeLog();
