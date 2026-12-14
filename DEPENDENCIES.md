# Nalika distribution and dependency inventory

## Choose a package

Both ZIPs contain the guide, editable source, 86 dashboard pages, tests and a local preview server. Extract either archive into a fresh directory, enter `nalika-bootstrap-6-alpha-2` and run `python3 tools/preview.py`. Open [the guide](http://127.0.0.1:54110/documentation/index.html#distribution). Use Node.js 22+ and `npm run preview:tables` instead to try 10,000 orders over loopback HTTP. The static server uses the browser-backed sample.

| Build command | ZIP in `dist/` | Network at runtime |
| --- | --- | --- |
| `npm run build` | `nalika-bootstrap-6-alpha-2.zip` | The guide and selected classic pages request optional fonts, scripts or styles. The 32 connected workspaces use local dependencies. |
| `npm run build:local` | `nalika-bootstrap-6-alpha-2-local.zip` | All runtime assets are local. Following an external link still requires a connection. |

Build with Python 3.9+ using `python3 tools/package.py` or `python3 tools/package.py --local`. The npm scripts run the same commands. A Git checkout uses tracked files and current working-tree contents. Stage new source files first. Each ZIP has a companion `.sha256` file. Use `shasum -a 256 -c filename.zip.sha256` in the output directory.

The first local build uses curl to fetch ten pinned distribution archives from the npm registry. It checks SHA-512 before reading allowlisted files. No third-party install scripts run. Reuse the cache with `npm run build:local -- --offline`. Use `--cache PATH` to share the cache with an offline computer. A missing or modified archive stops the build. The local ZIP already includes these files and can rebuild itself without the cache. Use a standard checkout to create both editions.

## Browser assets

[The lock file](tools/assets.lock.json) records exact registry URLs, package digests, original CDN URLs, browser files and notices. The local build writes the files and upstream license texts to `vendor/optional/<package>/<version>/`. Keep those notices with distributed copies. The Nalika license covers Nalika's own code. Each library has its own terms.

| Dependency | Pinned version | Notice | Purpose and behavior without the library |
| --- | --- | --- | --- |
| Bootstrap | 6.0.0-alpha.2 | [MIT](vendor/bootstrap/6.0.0-alpha.2/LICENSE) | Local in both editions. Required for tabs, dialogs, tooltips and menus. |
| Bootstrap Icons | 1.13.1 | [MIT](vendor/bootstrap-icons/1.13.1/LICENSE) | Local stylesheet and WOFF2 font in both editions. |
| Chart.js | 4.5.1 | MIT | Canvas examples display values or native sparklines when blocked. |
| CodeMirror | 5.65.18 | MIT | HTML and JavaScript samples stay editable as text. |
| Cropper.js | 2.1.0 | MIT | Image preview only when blocked. The local edition includes cropping. |
| FullCalendar | 6.1.20 | MIT | The agenda supports filters, creation, details and deletion. |
| Highlight.js CDN assets | 11.11.1 | BSD-3-Clause | The guide keeps its code blocks without syntax highlighting. |
| noUiSlider | 15.8.1 | MIT | Native range controls replace the slider widgets. |
| Pickr | 1.9.1 | MIT | Native color inputs still update the preview. |
| Quill | 2.0.3 | BSD-3-Clause | Editing and mail previews work without the rich toolbar. |
| SortableJS | 1.15.6 | MIT | Keyboard controls move items and change task status without dragging. |
| Tom Select | 2.4.6 | Apache-2.0 | Standard select fields retain their choices. |

The standard edition references [ApexCharts 5.3.6](https://apexcharts.com/license/) on four dashboards. No copy of ApexCharts is included in either archive. When it is unavailable, the dashboard draws SVG plots and exposes values in a table. The local edition always uses that renderer. The guide uses the system font stack when Inter and JetBrains Mono are unavailable. The dashboard uses installed fonts. The standard map requests OpenStreetMap only after an explicit click. The local edition shows coordinates and an external map link.

The product table, notifications, file inputs, menus and connected workspaces use built-in browser or Nalika code. The optional libraries above describe active page dependencies. The legacy source tree also includes unused examples and compatibility files. Playwright is a development dependency pinned in [package-lock.json](package-lock.json). It is never loaded by dashboard users.

## Verify the ZIPs

1. Install Node.js 22+, Python 3.9+ and curl. Run `npm ci` and `npx playwright install chromium webkit` in the checkout.
2. Run `npm run test:release`. Add `-- --offline` after the cache is populated. The command builds each edition twice in separate directories, compares hashes, extracts and checks the files, and runs tests against loopback servers from the extracted directories.
3. Review the terminal output and `dist/verification.json`. A passing run records SHA-256 digests and completed checks. Reproducibility is measured on the same Python and compression toolchain. The build fixes ordering, modes, ZIP timestamps and compression settings.
4. For a separate analytics check, start the preview and run `npm run test:analytics`. Set `BASE` to the preview directory ending in `/nalika/` if needed. The test enters unique fictional markers into sign-in, mail, comment and local-file examples. It inspects URLs, request bodies and headers, blocks third-party traffic and fails if a marker enters a request. No analytics is expected in either ZIP. This check covers the exercised paths. A deployed site may inject its own scripts and should be tested separately.

The release check waits for initialized tabs, then uses the keyboard. It also delays Bootstrap on purpose. The tests exercise one-time theme URLs, preserved query parameters, guide links, gallery tasks and isolated resets, forms, data tables, linked returns, team roles, reports and Arabic and German layouts. The build never deploys to a server, creates a release or changes Git refs.
