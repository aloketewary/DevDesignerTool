import { Routes } from '@angular/router';
import { toolIds } from './shared/utils/tool-nav';
import { toolPage, toolPageDescription, toolPageTitle } from './shared/utils/tool-pages';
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
    path: 'about',
    title: 'About',
    data: {
      description: 'About Dev Designer Tool: what it includes, its changelog and the licences of the open-source material it uses.'
    },
    loadComponent: () => import('./about/components/about/about.component').then(m => m.AboutComponent)
  },
  { path: 'prompt', redirectTo: 'ai/prompt', pathMatch: 'full' },
  { path: 'ai', redirectTo: 'ai/prompt', pathMatch: 'full' },
  {
    path: 'ai/prompt',
    title: toolPage('prompt').title,
    data: { description: toolPage('prompt').description },
    loadComponent: () => import('./prompt/components/prompt/prompt.component').then(m => m.PromptComponent)
  },
  {
    path: 'ai/tokens',
    title: toolPage('tokens').title,
    data: { base: 'ai', tool: 'tokens', tools: ['tokens'], description: toolPage('tokens').description },
    loadComponent: () => import('./text-tools/components/text-tools/text-tools.component').then(m => m.TextToolsComponent)
  },
  {
    path: 'ai/structured',
    title: toolPage('structured').title,
    data: { description: toolPage('structured').description },
    loadComponent: () => import('./ai-tools/components/structured-output/structured-output.component').then(m => m.StructuredOutputComponent)
  },
  {
    path: 'ai/context',
    title: toolPage('context').title,
    data: { description: toolPage('context').description },
    loadComponent: () => import('./ai-tools/components/context-fit/context-fit.component').then(m => m.ContextFitComponent)
  },
  {
    path: 'ai/mcp',
    title: toolPage('mcp').title,
    data: { description: toolPage('mcp').description },
    loadComponent: () => import('./ai-tools/components/tool-schema/tool-schema.component').then(m => m.ToolSchemaComponent)
  },
  {
    path: 'ai/window',
    title: toolPage('window').title,
    data: { description: toolPage('window').description },
    loadComponent: () => import('./ai-tools/components/context-window/context-window.component').then(m => m.ContextWindowComponent)
  },
  {
    path: 'ai/chunks',
    title: toolPage('chunks').title,
    data: { description: toolPage('chunks').description },
    loadComponent: () => import('./ai-tools/components/rag-chunking/rag-chunking.component').then(m => m.RagChunkingComponent)
  },
  { path: 'frontend', redirectTo: 'frontend/shadow', pathMatch: 'full' },
  {
    path: 'frontend/shadow',
    title: toolPage('shadow').title,
    data: { description: toolPage('shadow').description },
    loadComponent: () => import('./frontend-tools/components/box-shadow/box-shadow.component').then(m => m.BoxShadowComponent)
  },
  {
    path: 'frontend/radius',
    title: toolPage('radius').title,
    data: { description: toolPage('radius').description },
    loadComponent: () => import('./frontend-tools/components/border-radius/border-radius.component').then(m => m.BorderRadiusComponent)
  },
  {
    path: 'frontend/gradient',
    title: toolPage('gradient').title,
    data: { description: toolPage('gradient').description },
    loadComponent: () => import('./frontend-tools/components/gradient/gradient.component').then(m => m.GradientComponent)
  },
  {
    path: 'frontend/grid',
    title: toolPage('grid').title,
    data: { description: toolPage('grid').description },
    loadComponent: () => import('./frontend-tools/components/grid-builder/grid-builder.component').then(m => m.GridBuilderComponent)
  },
  {
    path: 'frontend/flex',
    title: toolPage('flex').title,
    data: { description: toolPage('flex').description },
    loadComponent: () => import('./frontend-tools/components/flexbox/flexbox.component').then(m => m.FlexboxComponent)
  },
  {
    path: 'frontend/units',
    title: toolPage('units').title,
    data: { description: toolPage('units').description },
    loadComponent: () => import('./frontend-tools/components/units/units.component').then(m => m.UnitsComponent)
  },
  {
    path: 'frontend/viewport',
    title: toolPage('viewport').title,
    data: { description: toolPage('viewport').description },
    loadComponent: () => import('./frontend-tools/components/viewport/viewport.component').then(m => m.ViewportComponent)
  },
  {
    path: 'frontend/aspect',
    title: toolPage('aspect').title,
    data: { description: toolPage('aspect').description },
    loadComponent: () => import('./frontend-tools/components/aspect-ratio/aspect-ratio.component').then(m => m.AspectRatioComponent)
  },
  {
    path: 'frontend/svg',
    title: toolPage('svg').title,
    data: { description: toolPage('svg').description },
    loadComponent: () => import('./frontend-tools/components/svg-tool/svg-tool.component').then(m => m.SvgToolComponent)
  },
  {
    path: 'frontend/image',
    title: toolPage('image').title,
    data: { description: toolPage('image').description },
    loadComponent: () => import('./frontend-tools/components/image-base64/image-base64.component').then(m => m.ImageBase64Component)
  },
  {
    path: 'frontend/fluid',
    title: toolPage('fluid').title,
    data: { description: toolPage('fluid').description },
    loadComponent: () => import('./frontend-tools/components/fluid-type/fluid-type.component').then(m => m.FluidTypeComponent)
  },
  { path: 'devops', redirectTo: 'devops/cidr', pathMatch: 'full' },
  {
    path: 'devops/cidr',
    title: toolPage('cidr').title,
    data: { description: toolPage('cidr').description },
    loadComponent: () => import('./devops-tools/components/cidr/cidr.component').then(m => m.CidrComponent)
  },
  {
    path: 'devops/docker',
    title: toolPage('docker').title,
    data: { description: toolPage('docker').description },
    loadComponent: () => import('./devops-tools/components/docker-compose/docker-compose.component').then(m => m.DockerComposeComponent)
  },
  {
    path: 'devops/env',
    title: toolPage('env').title,
    data: { description: toolPage('env').description },
    loadComponent: () => import('./devops-tools/components/env-file/env-file.component').then(m => m.EnvFileComponent)
  },
  {
    path: 'devops/http',
    title: toolPage('http').title,
    data: { description: toolPage('http').description },
    loadComponent: () => import('./devops-tools/components/http-reference/http-reference.component').then(m => m.HttpReferenceComponent)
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
        path: 'vision',
        title: 'Color blindness simulator',
        data: {
          description: 'See a text and background color, or an image, as people with protanopia, deuteranopia, tritanopia or achromatopsia see it, with contrast and difference scores.'
        },
        loadComponent: () => import('./colors/components/vision/vision.component').then(m => m.VisionComponent)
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
    title: toolPageTitle('json'),
    resolve: { description: toolPageDescription('json') },
    data: { base: 'json', tools: toolIds('json') },
    loadComponent: () => import('./text-tools/components/text-tools/text-tools.component').then(m => m.TextToolsComponent)
  },
  { path: 'text', redirectTo: 'text/separator', pathMatch: 'full' },
  { path: 'text/tokens', redirectTo: 'ai/tokens', pathMatch: 'full' },
  {
    path: 'text/:tool',
    title: toolPageTitle('text'),
    resolve: { description: toolPageDescription('text') },
    data: { base: 'text', tools: toolIds('text') },
    loadComponent: () => import('./text-tools/components/text-tools/text-tools.component').then(m => m.TextToolsComponent)
  },
  {
    path: '**',
    title: 'Page not found',
    data: { noindex: true },
    loadComponent: () => import('./shared/components/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent)
  }
];
