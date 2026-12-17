# Runtime data status

Runtime configuration is bundled from `src/assets/config/app_config.json` by `ConfigLoaderService`. Its data URLs point to packaged `src/assets/config/` files, so startup performs no remote config request and has no `APP_INITIALIZER` wait.

| Required data | Packaged runtime source | Checked-in source/details |
| --- | --- | --- |
| App config | `src/assets/config/app_config.json` | Local-path config; the docs config still contains remote URLs and is not imported |
| Main tabs | `src/assets/config/main_tabs.json` | `docs/config/main_tabs.json` |
| Material icons | `src/assets/config/icon_data.json` | `docs/config/icon_data.json`; existing MDI selection also uses this dataset |
| Font Awesome icons | `src/assets/config/font_awesome_icon_data.json` | `docs/config/font_awesome_icon_data.json` |
| Icon collection list | `src/assets/config/icons_list.json` | `docs/config/icons_list.json` |
| Colors | `src/assets/config/color_data.json` | `docs/config/color_data.json` |
| Changelog | `src/assets/config/about_data.json` | `docs/config/about_data.json` |
| Font catalog | `src/assets/config/fonts_data.json` | Identical to `src/assets/fonts_data.json`; 884 records use `family`, `category`, and `files.regular` fields consumed by `FontComponent`. `docs/config/fonts_data.json` has 877 records in incompatible `name`/`fontData` shape and is not used by the app. |
| English translations | `src/assets/i18n/locale-en.json` | Includes all English strings from `docs/config/locale-en.json`, including About-page labels |

The repository has no dedicated MDI catalog, language-selector dataset, popup-color dataset, or non-English locale file. The old service referenced missing `LANG_DATA_URL` and `POPUP_COLOR_DATA` config values; those methods now return empty lists. Unknown saved locale IDs fall back to the packaged English translation. No missing dataset was invented.
