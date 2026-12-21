import { Routes } from '@angular/router';
export const routes: Routes = [
  {
    path: '',
    title: 'Dev Designer Tool – Free Icons, Google Fonts & Color Tools',
    data: {
      description: 'DevDesignerTool by aloketewary: free browser tools for icons, Google Fonts, a color inspector, contrast checker and Material palettes for app developers.'
    },
    loadComponent: () => import('./dashboard/dashboard.component').then(m => m.DashboardComponent)
  },
  {
    path: 'icons',
    title: 'Icon library',
    data: {
      description: 'Search icon sets for app development, including Material, Material Design Icons, Font Awesome and open-source collections.'
    },
    loadComponent: () => import('./icons/components/icon/icon.component').then(m => m.IconComponent)
  },
  {
    path: 'fonts',
    title: 'Fonts',
    data: {
      description: 'Browse Google Fonts, Fontsource and Fontshare families with live previews and the styles available for each.'
    },
    loadComponent: () => import('./fonts/font/font.component').then(m => m.FontComponent)
  },
  {
    path: 'fonts/:fontId',
    title: 'Font preview',
    data: {
      description: 'Live preview of a font and the styles it is available in.'
    },
    loadComponent: () => import('./fonts/preview/font-preview.component').then(m => m.FontPreviewComponent)
  },
  {
    path: 'palletes',
    title: 'Palette',
    // Unfinished screen, hidden from navigation. Keep it out of search results.
    data: { noindex: true },
    loadComponent: () => import('./palletes/components/palletes/palletes.component').then(m => m.PalletesComponent)
  },
  {
    path: 'about',
    title: 'About',
    data: {
      description: 'About Dev Designer Tool: what it includes, its changelog and the licences of the open-source material it uses.'
    },
    loadComponent: () => import('./about/components/about/about.component').then(m => m.AboutComponent)
  },
  {
    path: 'prompt',
    title: 'Prompt',
    data: {
      description: 'Turn a short request into a structured prompt for any AI assistant. Nothing leaves your browser.'
    },
    loadComponent: () => import('./prompt/components/prompt/prompt.component').then(m => m.PromptComponent)
  },
  {
    path: 'about/terms',
    title: 'Terms of use',
    data: { description: 'Terms of use for Dev Designer Tool.' },
    loadComponent: () => import('./about/components/terms/terms.component').then(m => m.TermsComponent)
  },
  {
    path: 'about/privacy',
    title: 'Privacy policy',
    data: { description: 'Privacy policy for Dev Designer Tool.' },
    loadComponent: () => import('./about/components/privacy/privacy.component').then(m => m.PrivacyComponent)
  },
  {
    path: 'about/licence',
    title: 'Licences',
    data: {
      description: 'Licences for the icon sets, fonts and libraries used in Dev Designer Tool.'
    },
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
        data: {
          description: 'Convert any color between HEX, RGB, HSL, OKLCH and CMYK, and copy it as CSS variables, Tailwind, Swift, Android XML or Compose.'
        },
        loadComponent: () => import('./colors/components/inspector/inspector.component').then(m => m.InspectorComponent)
      },
      {
        path: 'contrast',
        title: 'Contrast checker',
        data: {
          description: 'Check text and background contrast with WCAG 2 AA and AAA results, APCA Lc and the closest passing text color.'
        },
        loadComponent: () => import('./colors/components/contrast/contrast.component').then(m => m.ContrastComponent)
      },
      {
        path: 'generator',
        title: 'Color generator',
        data: {
          description: 'Generate brand and semantic color scales from 50 to 900 and export them as Android colors.xml, Flutter, CSS variables or W3C design tokens.'
        },
        loadComponent: () => import('./colors/components/generator/generator.component').then(m => m.GeneratorComponent)
      },
      {
        path: 'material',
        title: 'Material palette',
        data: {
          description: 'The Material Design color palette with copy formats for every shade.'
        },
        loadComponent: () => import('./colors/components/colors/colors.component').then(m => m.ColorsComponent)
      }
    ]
  },
  {
    path: 'palette',
    title: 'Palette',
    data: {
      description: 'Preview a color palette on mobile and desktop sample screens. The palette is shared through the URL.'
    },
    loadComponent: () => import('./colors/components/palette/palette.component').then(m => m.PaletteComponent)
  },
  {
    path: 'templates',
    title: 'Templates',
    // Unfinished screen, hidden from navigation. Keep it out of search results.
    data: { noindex: true },
    loadComponent: () => import('./templates/components/blog-posts/blog-posts.component').then(m => m.BlogPostsComponent)
  },
  {
    path: 'kit',
    title: 'Project kit',
    data: {
      description: 'Generate colors, a font and a Tailwind config for your project, and download them as one kit.'
    },
    loadComponent: () => import('./kit/components/kit/kit.component').then(m => m.KitComponent)
  },
  {
    path: 'handoff',
    title: 'Design handoff',
    // Shared links carry the palette in the query. They are for people, not search results.
    data: { noindex: true },
    loadComponent: () => import('./handoff/components/handoff/handoff.component').then(m => m.HandoffComponent)
  },
  { path: 'json', redirectTo: 'json/format', pathMatch: 'full' },
  {
    path: 'json/:tool',
    title: 'JSON tools',
    data: {
      base: 'json',
      tools: ['format', 'compare'],
      description: 'Free browser tools for JSON: format, minify and compare two documents, with the differences listed by path.'
    },
    loadComponent: () => import('./text-tools/components/text-tools/text-tools.component').then(m => m.TextToolsComponent)
  },
  { path: 'text', redirectTo: 'text/separator', pathMatch: 'full' },
  {
    path: 'text/:tool',
    title: 'Text tools',
    data: {
      base: 'text',
      tools: ['separator', 'base64', 'url', 'lines', 'uuid', 'hash', 'jwt', 'time'],
      description: 'Free browser tools for text: separate lists, Base64, URL encoding, JSON, line cleanup, UUIDs and SHA-256 hashes.'
    },
    loadComponent: () => import('./text-tools/components/text-tools/text-tools.component').then(m => m.TextToolsComponent)
  },
  {
    path: '**',
    title: 'Page not found',
    data: { noindex: true },
    loadComponent: () => import('./shared/components/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent)
  }
];
