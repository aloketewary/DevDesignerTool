# Icon sources and attribution

This page records where each icon collection in the Icon Browser comes from, what license covers it, and what notice must ship with it. It covers all 14 collections listed in [`icons_list.json`](../src/assets/config/icons_list.json).

The machine-readable registry is [`icon_sources.json`](../src/assets/config/icon_sources.json). The registry is authoritative: if this page and the registry disagree, fix this page. Facts below were checked on 2026-12-21 (task 1.6) against the registry, `scripts/generate-icon-sets.mjs`, `package.json`, and the generated bundles.

## How to read the status values

| Term | Meaning |
| --- | --- |
| **verified** | Source, exact version, license, and the notice to ship are identified from release evidence. The collection may be offered for search and export. |
| **unverified** | Something required is still open. The collection is listed, shows its reason, and is excluded from search, selection, and export. |
| **file exists** | A data file is present at `dataPath`. This says nothing about rights. |
| **redistribution approved** | `status` is `verified` in the registry. Only this lets a collection through. |

A data file existing never implies approval. `mdi.json` exists and is still unverified.

Values this page cannot confirm are labelled **unverified** or **not recorded**. Nothing is inferred from the one-line descriptions in `icons_list.json`.

## All 14 records

Counts are icons in the generated bundle (or entries in the data file for `fa`).

| ID | Collection | Source and version | License | Icons | Status |
| --- | --- | --- | --- | --- | --- |
| `material-filled` | Google Material Icons (filled) | npm `@material-design-icons/svg` 0.14.13, tag v0.14.13 (commit e38157d) | Apache-2.0 | 2122 | verified |
| `material-outlined` | Google Material Icons Outlined | same package and tag | Apache-2.0 | 2122 | verified |
| `material-round` | Google Material Icons Round | same package and tag | Apache-2.0 | 2122 | verified |
| `material-sharp` | Google Material Icons Sharp | same package and tag | Apache-2.0 | 2122 | verified |
| `mdi` | Material Design Icons | npm `@mdi/svg` 7.4.47 | Apache-2.0 under the Pictogrammers Free License, with per-icon exceptions | 7188 | **unverified** |
| `fa` | Font Awesome 4.7 | Font Awesome 4.7.0 (class names only, no artwork) | OFL-1.1 (font), MIT (CSS/LESS/Sass), CC BY 3.0 (other files) | 786 names | verified |
| `fa6-solid` | Font Awesome 6 Solid | npm `@fortawesome/fontawesome-free` 6.7.2 | CC-BY-4.0 | 1402 | verified |
| `fa6-regular` | Font Awesome 6 Regular | same package | CC-BY-4.0 | 163 | verified |
| `fa6-brands` | Font Awesome 6 Brands | same package | CC-BY-4.0 | 495 | verified |
| `lucide` | Lucide | npm `lucide-static` 1.94.0 | ISC, plus MIT for Feather-derived icons | 2524 | verified |
| `tabler` | Tabler Icons (outline) | npm `@tabler/icons` 3.59.0 | MIT | 5618 | verified |
| `heroicons` | Heroicons (24px outline) | npm `heroicons` 2.2.0 | MIT | 324 | verified |
| `phosphor` | Phosphor Icons (regular) | npm `@phosphor-icons/core` 2.1.1 | MIT | 1512 | verified |
| `bootstrap` | Bootstrap Icons | npm `bootstrap-icons` 1.13.2 | MIT | 2078 | verified |

The registry also holds each record's `sourceUrl`, `licenseUrl`, `attribution` text, `verifiedOn`, `rendererKind` (`inline-svg` or `font-class`), and `svgExportAllowed`. Use those fields as the source for UI text.

### How the 13 verified records were checked

- Each generated bundle is byte-identical to a fresh regeneration from the pinned npm package.
- Each package's SHA-512 integrity hash was checked against `yarn.lock`.
- License text was read from the tagged upstream release. Phosphor is the exception: upstream `phosphor-icons/core` has no `2.1.1` git tag, so the version is identified by the npm package and its integrity hash, and the license is read from the published package.
- The generator normalizes SVG whitespace and adds `fill="currentColor"` when the root has no `fill`. It does not alter artwork, and it keeps upstream comments.

## Per-collection notes

### Google Material Icons (four styles)

- Source: `@material-design-icons/svg` 0.14.13 from marella/material-design-icons, Apache-2.0, tag v0.14.13.
- Attribution: Google requests attribution but does not require it. The registry text credits Google and names the license.
- Categories come from [`icon_data.json`](../src/assets/config/icon_data.json) (890 entries, 16 categories), matched by icon name. The provenance of `icon_data.json` is **unverified**, so the generator treats its categories as display labels only. Icons without a match go to "More icons".
- These are the classic Material Icons, not Material Symbols. Do not describe them as Material Symbols.
- The registry no longer has a single `material` record. The four style IDs replace it.

### Material Design Icons (`mdi`): unverified

Source and version are confirmed: `@mdi/svg` 7.4.47, and the bundle matches that package minus deprecated icons.

What is not cleared:

- The upstream license is Apache-2.0 under the Pictogrammers Free License, but it says some icons are redistributed under their own licenses.
- Upstream publishes no per-icon list of those licenses or their notices.
- The bundle drops the per-icon `author` field, so icon-level notices cannot be identified from the shipped data.

This is a gap in the evidence. It is not a claim that MDI forbids redistribution.

Excluded from the bundle: 259 deprecated icons, including 242 brand and logo icons that the license excludes.

The record clears if either of these happens:

1. Upstream gives a per-icon license statement, and the shipped data keeps whatever notices it requires.
2. The project decides, and records, that the Apache-2.0 grant alone is enough.

Until then `mdi.json` stays in the build but the app keeps the collection unavailable, and `svgExportAllowed` is `false`.

### Font Awesome 4.7 (`fa`)

- [`font_awesome_icon_data.json`](../src/assets/config/font_awesome_icon_data.json) has 786 names: 675 icon ids plus 111 aliases from `src/icons.yml` in v4.7.0.
- The data file holds class names only. It contains no artwork, so `svgExportAllowed` is `false` and the entry renders by class (`font-class`).
- The font and CSS load from cdnjs 4.7.0 (see `src/index.html`).
- License split for 4.7.0: font under OFL-1.1, CSS/LESS/Sass under MIT, other files (such as `icons.yml`) under CC BY 3.0. Upstream says attribution has not been required since Font Awesome 3.0. The registry still carries a credit line.
- Brand icons in this set are trademarks of their owners.

### Font Awesome 6 Free (`fa6-solid`, `fa6-regular`, `fa6-brands`)

- Source: `@fortawesome/fontawesome-free` 6.7.2. Icons are CC-BY-4.0, which requires attribution.
- Each bundled SVG keeps the upstream Font Awesome Free copyright and license comment. The generator preserves comments. Do not strip them.
- Categories come from the package's `metadata/categories.yml`.
- Brand icons are trademarks of their owners. The license covers the artwork, not the marks.

### Lucide

- Source: `lucide-static` 1.94.0, 2524 SVGs.
- Licenses: ISC, plus MIT for icons derived from Feather. Both notices must ship, including the Cole Bemis copyright (2013-present).
- Each SVG keeps its `@license lucide-static v1.94.0 - ISC` comment.

### Tabler, Heroicons, Phosphor, Bootstrap Icons

- All MIT. Each needs its copyright notice and MIT text to ship with the app.
- Their SVGs carry no per-file notice, so the app must supply it elsewhere.
- Scope: Tabler outline only, Heroicons 24px outline only, Phosphor regular weight only.
- Sources: `@tabler/icons` 3.59.0, `heroicons` 2.2.0, `@phosphor-icons/core` 2.1.1, `bootstrap-icons` 1.13.2.

## Attribution requirements

| Requirement | Applies to |
| --- | --- |
| Apache-2.0 license text must ship | `material-*` (and `mdi`, once cleared) |
| MIT license text and copyright must ship | `tabler`, `heroicons`, `phosphor`, `bootstrap`, and the Feather-derived part of `lucide` |
| ISC notice must ship | `lucide` |
| CC BY 4.0 attribution required, upstream SVG comments kept | `fa6-solid`, `fa6-regular`, `fa6-brands` |
| Font Awesome 4.7.0 notices (OFL-1.1, MIT, CC BY 3.0) | `fa` |
| Credit to Google requested, not required | `material-*` |
| Trademark note for brand icons | `fa`, `fa6-brands` |

Per-file notices exist only in Lucide and Font Awesome 6 SVGs. For every other collection the notice must come from a shipped license file or an in-app credits view.

**Open item:** the repository has no root `LICENSE` and no third-party notices file, so a shipped bundle of the license texts above does not exist yet. Registering a collection as verified records the rights. It does not create that notice file. Task 9.2 links this page from the README, which does not by itself satisfy the shipping requirement.

## Exclusions

- **`mdi`**: unverified, excluded from search, selection, and export. See above.
- **MDI deprecated icons**: 259 dropped from the bundle, including 242 brand and logo icons.
- **`fa`**: no SVG export. It has class names only.
- **Not bundled by design**: Tabler filled variants, Heroicons solid/mini/micro, Phosphor non-regular weights.
- **Keyword search**: deferred. Search uses names and ligatures only. The generator writes keywords from upstream tags, but they are not an approved search input.
- **Material Symbols**: not included.

## Updating icon data

### Generated SVG collections (every record except `fa`)

All 13 `icons/*.json` bundles, including `mdi`, come from pinned packages through `scripts/generate-icon-sets.mjs`. The `icons:generate` script in `package.json` runs that generator and then `scripts/generate-search-index.mjs`. The output folder `src/assets/config/icons/` is git-ignored and is regenerated before `yarn start` and `yarn build`.

To update a collection:

1. **Change the pin.** Edit the exact version in `devDependencies` in `package.json`, then run `yarn install` so `yarn.lock` updates.
2. **Re-run the generator.** Run `yarn icons:generate`. Read the per-set counts it prints and compare them with the table above.
3. **Re-verify the release.**
   - Find the matching upstream git tag. If none exists (as with Phosphor), identify the release by npm version and integrity hash.
   - Re-read the license file for that release. Confirm the license and copyright holder did not change.
   - Confirm the new bundle matches a clean regeneration and the `yarn.lock` hash.
   - Check whether comments or notices in the SVGs changed. Keep upstream comments.
   - For `mdi`, check again whether upstream now publishes per-icon licenses.
4. **Update the registry.** In `icon_sources.json`, change `version`, `sourceUrl`, `licenseUrl`, `license`, `attribution`, and `verifiedOn`. Set `status` to `unverified` and add an `unavailableReason` if any check fails.
5. **Update this page.** Fix the version, license, and icon counts in the table and per-collection notes.
6. **Run tests and the build.** `src/app/icons/models/collection-provenance.spec.ts` checks that the registry matches `icons_list.json` and that verified records have complete fields. It currently expects `mdi` to be the only unverified record, so update it when MDI clears.

The Material categories also depend on `icon_data.json`. If it changes, regenerate and recheck the category labels.

### Font Awesome 4.7 data file

No script generates `font_awesome_icon_data.json`. To change it, rebuild it from the exact Font Awesome release (`src/icons.yml` in the target tag), keep the `categories[].icons[]` shape, and check the entry count (786 now). Update the registry and this page. Update the cdnjs link in `src/index.html` if the version changes.

### Adding a new collection

1. Add the package and a builder to the generator.
2. Add a record to `icons_list.json`.
3. Add a record to `icon_sources.json` with `status: "unverified"` and a reason.
4. Complete the verification steps above, then flip it to `verified`.

A collection with no matching `icon_sources.json` record, or with `status` other than `verified`, must stay unavailable.

## Open and unverified items

- `mdi`: per-icon license and notice evidence (see above).
- `icon_data.json`: provenance of the file that supplies Material category labels.
- Third-party notice file that ships the Apache-2.0, MIT, and ISC texts and the CC BY credits.
- Font Awesome 4.7 keyword data: the current 786 entries have not been audited against the 4.7.0 source. Keyword repair stays deferred.
