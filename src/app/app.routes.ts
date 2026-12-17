import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Dashboard',
    loadComponent: () => import('./dashboard/dashboard.component').then(m => m.DashboardComponent)
  },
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
    path: 'fonts/:fontId',
    title: 'Font preview',
    loadComponent: () => import('./fonts/preview/font-preview.component').then(m => m.FontPreviewComponent)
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
    path: 'prompt',
    title: 'Prompt',
    loadComponent: () => import('./prompt/components/prompt/prompt.component').then(m => m.PromptComponent)
  },
  {
    path: 'about/terms',
    title: 'Terms of use',
    loadComponent: () => import('./about/components/terms/terms.component').then(m => m.TermsComponent)
  },
  {
    path: 'about/privacy',
    title: 'Privacy policy',
    loadComponent: () => import('./about/components/privacy/privacy.component').then(m => m.PrivacyComponent)
  },
  {
    path: 'about/licence',
    title: 'Licences',
    loadComponent: () => import('./about/components/licence/licence.component').then(m => m.LicenceComponent)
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
        path: 'generator',
        title: 'Color generator',
        loadComponent: () => import('./colors/components/generator/generator.component').then(m => m.GeneratorComponent)
      },
      {
        path: 'material',
        title: 'Material palette',
        loadComponent: () => import('./colors/components/colors/colors.component').then(m => m.ColorsComponent)
      }
    ]
  },
  {
    path: 'palette',
    title: 'Palette',
    loadComponent: () => import('./colors/components/palette/palette.component').then(m => m.PaletteComponent)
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
