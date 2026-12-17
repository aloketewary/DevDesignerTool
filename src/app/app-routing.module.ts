import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { PageNotFoundComponent } from './shared/components/page-not-found/page-not-found.component';

const routes: Routes = [
  { path: '', redirectTo: '/icons', pathMatch: 'full' },
  { path: 'icons', loadChildren: () => import('./icons/icons.module').then(m => m.IconsModule) },
  { path: 'fonts', loadChildren: () => import('./fonts/fonts.module').then(m => m.FontsModule) },
  { path: 'palletes', loadChildren: () => import('./palletes/palletes.module').then(m => m.PalletesModule) },
  { path: 'about', loadChildren: () => import('./about/about.module').then(m => m.AboutModule) },
  { path: 'colors', loadChildren: () => import('./colors/color.module').then(m => m.ColorModule) },
  { path: 'templates', loadChildren: () => import('./templates/templates.module').then(m => m.TemplatesModule) },
  { path: '**', component: PageNotFoundComponent, pathMatch: 'full' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
