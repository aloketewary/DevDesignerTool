import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: '/icons', pathMatch: 'full' },
  {
    path: 'icons',
    title: 'Icons',
    loadComponent: () => import('./icons/components/icon/icon.component').then(m => m.IconComponent)
  },
  {
    path: 'fonts',
    title: 'Fonts',
    loadComponent: () => import('./fonts/font/font.component').then(m => m.FontComponent)
  },
  {
    path: 'palletes',
    title: 'Palette',
    loadComponent: () => import('./palletes/components/palletes/palletes.component').then(m => m.PalletesComponent)
  },
  {
    path: 'about',
    title: 'About',
    loadComponent: () => import('./about/components/about/about.component').then(m => m.AboutComponent)
  },
  {
    path: 'colors',
    title: 'Colors',
    loadComponent: () => import('./colors/components/colors/colors.component').then(m => m.ColorsComponent)
  },
  {
    path: 'templates',
    title: 'Templates',
    loadComponent: () => import('./templates/components/blog-posts/blog-posts.component').then(m => m.BlogPostsComponent)
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./shared/components/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent)
  }
];
