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
    loadComponent: () => import('./colors/components/colors-shell/colors-shell.component').then(m => m.ColorsShellComponent),
    children: [
      { path: '', redirectTo: 'inspector', pathMatch: 'full' },
      {
        path: 'inspector',
        title: 'Color inspector',
        loadComponent: () => import('./colors/components/inspector/inspector.component').then(m => m.InspectorComponent)
      },
      {
        path: 'contrast',
        title: 'Contrast checker',
        loadComponent: () => import('./colors/components/contrast/contrast.component').then(m => m.ContrastComponent)
      },
      {
        path: 'material',
        title: 'Material palette',
        loadComponent: () => import('./colors/components/colors/colors.component').then(m => m.ColorsComponent)
      }
    ]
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
