# Dev Designer Tool

Icons, fonts and colors for faster app development. Angular 22, Angular Material 3, standalone components, signals and zoneless change detection.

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

## Notes

- The Pallete and Templates pages are unfinished. Their tabs are hidden in `src/assets/config/main_tabs.json`; the routes still exist.
- After a production deploy the Angular service worker caches the app. Users get a "new version available" prompt when a release is published.
