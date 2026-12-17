import { Observable } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, Resolve, Router, RouterStateSnapshot } from '@angular/router';

import { UiService } from '../../shared/services/ui.service';
import { AboutModel } from '../model/about.model';

@Injectable({
    providedIn: 'root'
})
export class AboutResolver implements Resolve<AboutModel[]> {
  private uiService = inject(UiService);
  private router = inject(Router);


  resolve(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<AboutModel[]> {
    return this.uiService.getChangeLog();
  }
}
