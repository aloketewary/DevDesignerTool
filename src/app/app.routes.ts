import { Routes } from '@angular/router';
import { aboutResolver } from './about/resolver/about.resolver';

export const routes: Routes = [
  { path: '', redirectTo: '/icons', pathMatch: 'full' },
  {
    path: 'icons',
    loadComponent: () => import('./icons/components/icon/icon.component').then(m => m.IconComponent)
  },
  {
    path: 'fonts',
    loadComponent: () => import('./fonts/font/font.component').then(m => m.FontComponent)
  },
  {
    path: 'palletes',
    loadComponent: () => import('./palletes/components/palletes/palletes.component').then(m => m.PalletesComponent)
  },
  {
    path: 'about',
    resolve: { about: aboutResolver },
    loadComponent: () => import('./about/components/about/about.component').then(m => m.AboutComponent)
  },
  {
    path: 'colors',
    loadComponent: () => import('./colors/components/colors/colors.component').then(m => m.ColorsComponent)
  },
  {
    path: 'templates',
    loadComponent: () => import('./templates/components/blog-posts/blog-posts.component').then(m => m.BlogPostsComponent)
  },
  {
    path: '**',
    loadComponent: () => import('./shared/components/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent)
  }
];
