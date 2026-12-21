# Dev Designer Tool

Icons, fonts and colors for faster app development. Angular 22, Taiga UI, standalone components, signals and zoneless change detection.

## Scripts

| Command | What it does |
| --- | --- |
| `yarn start` | Dev server on `http://localhost:4500/` |
| `yarn build` | Production build into `dist/DevDesignerTool/browser`, including the service worker |
| `yarn build:dev` | Development build |
| `yarn test` | Unit tests with Karma in a visible Chrome |
| `yarn test:ci` | Headless unit tests with coverage (what CI runs) |
| `yarn lint` | ESLint with `angular-eslint` |

## Data

App data (icons, fonts, colors, changelog, translations) is bundled under `src/assets` and ships with each release. There are no runtime requests to remote data sources. `docs/config` keeps the reference copies.

## Theme

Material 3 tokens from `src/themes/dev-designer-tool.theme.scss` (teal accent, Geist). Light and dark mode is handled by `ThemeService`, which toggles a `dark-theme` class on `<html>` and stores the choice in `localStorage` (`devThemeMode`).

## Color tools

- `/colors/inspector`: paste or pick any color (hex, rgb, hsl, oklch, CSS names, or the browser eyedropper) and copy it as HEX, RGB, HSL, OKLCH, CMYK, a CSS variable, Tailwind, Swift, Android XML or Compose.
- `/colors/contrast`: WCAG 2 ratio with AA/AAA checks, APCA Lc, and the closest passing text color.
- `/palette`: the palette from the `?p=` URL on mobile and desktop sample screens. A refresh keeps it.
- `/colors/generator`: Shuffle or pick a primary color for random brand and semantic scales (50 to 900) with role tokens. Export as Android `colors.xml`, Flutter `MaterialColor` Dart, CSS variables or W3C design tokens, then open it with "Use in palette". Also shows the reference palette.
- `/colors/material`: the Material palette with per-shade copy formats.

The selected colors live in the URL (`?c=`, `?fg=&bg=`), so a link shares the exact state. Color math uses [culori](https://culorijs.org).

## Notes

- The Pallete and Templates pages are unfinished. Their tabs are hidden in `src/assets/config/main_tabs.json`; the routes still exist.
- After a production deploy the Angular service worker caches the app. Users get a "new version available" prompt when a release is published.
## License
The code is released under the [MIT License](LICENSE). Icons, fonts and other third-party material keep their own licenses, listed on the app's Licences page.
