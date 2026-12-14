# Changelog

All notable changes to the Nalika admin dashboard template.

## [4.0.0-alpha.25] - 2026-12-14

- Added the Node.js and SQLite operations starter to both dashboard ZIPs and as a separate download. This includes the alpha.24 account, role, session and audit features.
- Linked customers, inventory, ticket assignment, returns, receipts and partial account credits. The version 1 database upgrade preserves previous orders and leaves unknown stock uncounted.
- Added a prefilled HTTPS demo with copyable credentials and a separate temporary workspace for each visit. The public demo clears on sign-out or after 30 minutes.
- Kept the workflow gallery and all 86 dashboard routes available without signing in.

## [4.0.0-alpha.23] - 2026-12-14

- Added a workflow gallery with direct links for fulfillment, follow-ups, support triage and retention analysis.
- Captured real light and dark screenshots for desktop and phone layouts. Added a keyboard-accessible preview with links to the source.
- Kept each example in its own tab-scoped storage with completion feedback, progress and a confirmed reset.
- Added German and Arabic gallery labels and offline browser checks for both ZIPs.

## [4.0.0-alpha.22] - Preview

- Added standard and local asset builds, locked browser dependencies, per-package licenses, ZIP checksums and extracted-package verification.
- Removed unused scripts and styles. Added native product sorting and notifications, offline dashboard charts, a calendar agenda and form fallbacks.
- Completed the 12-month sample sessions series and matched the offline chart colors to their legends.
- Added delayed keyboard tests, guide and cache key validation, blocked-host workflows and separate checks for demo inputs in outgoing requests.

## [4.0.0-alpha.21] - Preview

- Added a language picker with English, German and Arabic, automatic reading direction and an independent direction override.
- Updated workspace and classic dashboard layouts for right-to-left navigation, including drawers, table tools, breadcrumbs, menus and forms.
- Localized labels, dates, USD amounts, counts, chart labels and report comparisons. Preserved IDs, saved view settings, table sort order and CSV values.
- Fixed chronological and numeric sorting for dates and USD values in the classic product table.
- Added local examples, a translation guide, unit checks and browser journeys for saved views, exports and returns across languages.

## [4.0.0-alpha.20] - Preview

- Added partial returns from support tickets and fulfilled orders with quantity checks, linked tickets, restock or write-off decisions and simulated account credits.
- Added a searchable queue, case history and a Store overview shortcut for flagged or overdue cases. Ticket, order, inventory, customer and activity views link to the same case.
- Added a Returns tab to Reports with equal-period comparisons and filtered CSVs. Credits appear separately from subscription invoices.
- Connected role previews to return actions. Added tests for stale forms, duplicate requests and credits, failed writes, inventory decisions and report totals.

## [4.0.0-alpha.19] - Preview

- Added Team & access with searchable members, role changes, suspension, restoration and member history.
- Added seven-day sample invitations, renewal, revocation and simulated acceptance. Existing invitations retain their creation dates.
- Connected active members to ticket, account, sales and project assignment menus. Suspended members keep prior assignments.
- Added a permission matrix, editable roles, a read-only Viewer and a tab-specific preview for connected workspace actions.
- Added sample devices, individual and bulk sign-out, a searchable change history and a shortcut from the shared account menu.
- Added an optional loopback invitation check with HTTP 200 and 403 examples, and browser and unit tests for role changes, invitation expiry, session controls and conflicting edits.

## [4.0.0-alpha.18] - Preview

- Added selection across pages, exclusions, bulk review, progress, conflict reporting and retryable updates to Orders, Customers and Support.
- Added responsive record cards, mobile sorting, adjustable page sizes and CSV export for selected or filtered records. Saved views remember the source and page size.
- Added a separate 10,000-order example with optional HTTP paging and a browser fallback for static hosting.
- Added unit and browser tests for filtering, exports, stale responses, cross-tab edits, failed writes and interrupted bulk operations.
- Fixed customer keyword searches when the optional name filter is blank.

## [4.0.0-alpha.17] - Preview

- Added Layout builder with live Store overview, Orders and Settings pages. Preview sidebar or horizontal navigation, theme, accent, corners, content width and spacing.
- Added local JSON import and export and an offline starter ZIP with three pages, a blank starter, five recipes, styles, JavaScript and licenses.
- Added interactive examples for filters, responsive tables, edit dialogs, date ranges and revenue charts in Component library. Existing workspace components remain available.
- Added browser checks for exported ZIPs, blocked networks, responsive layouts, duplicated components and keyboard behavior. Matched the shared toolbar accessible names to their visible labels.

## [4.0.0-alpha.16] - 2026-12-14

### Classic dashboards and examples

- Rebuilt Store overview, Analytics, Project dashboard, Statistics and Widgets with consistent spacing, chart labels, controls and responsive layouts in both themes.
- Added matching monthly and quarterly exports for Sales and Orders, table fallbacks for unavailable charts, linked recent orders and product rankings from the session catalog.
- Connected project progress and task moves to the existing board and calendar. Use a drag handle or the status menu. The sprint history remains sample data.
- Refreshed the inbox, message view, composer, file manager, article index and article reader. Mail flags last for the tab session. Message previews, file selections and comments stay local.
- Repaired example links on Buttons, Tabs and the editor page. Added Chromium and WebKit checks for the classic pages with `npm run test:classic`.
- Updated the setup guide, linked all 84 routes and refreshed the store, project and workspace screenshots.

## [4.0.0-alpha.15] - 2026-12-14

- Align inputs, dropdowns, action buttons and field groups in both themes. Respect textarea rows, draw clear field boundaries and improve focus and close controls.
- Give every page a single primary heading. Connect visible labels to controls and adapt settings tabs to narrow cards.
- Share panel shapes and metric layouts across Statistics, Widgets and Overview. Restore missing trend charts.
- Keep payment tab indicators within their labels and reserve room beside the footer for Back to top.
- Add an editable sample catalog and a separate product and cart demo with finishes, totals, undo and empty states. Payment, comment and review forms stay local.
- Show a fictional store report with a responsive preview and working PDF links, including in browsers without inline PDF support.
- Add browser regression coverage for Chromium and WebKit and unit tests for the sample cart.

## [4.0.0-alpha.14] - 2026-12-13

- Switch between Light, Dark and System on all 84 pages. Dark remains the default. The preference follows navigation and syncs across tabs.
- Preview the selected palette, table density and desktop sidebar in Appearance before saving.
- Change chart colors without losing the selected period. Keep drafts and filters when changing modes.
- Improve analytics tile sizing and sparkline layout at narrow widths.
- Add theme and chart regression tests, direct demo links and updated setup instructions.

## [4.0.0-alpha.13] - 2026-12-13

- Reconstruct 31 workspace routes with connected sample accounts, subscriptions, invoices, orders, stock, deals, projects and support.
- Add saved table views, record search, action inbox, activity history, customer profile and comparison reports with filtered CSV files.
- Keep the standalone events example at `events.html`. The project calendar and task board share tasks.
- Add 25 component examples, appearance controls, starter page, local preview server and regression tests.
- See [WORKSPACES.md](WORKSPACES.md) for reproduction steps and differences from the historical alpha.

## [4.0.0-alpha.1.1] - 2026-12-13

- Keep demo login and credit card values out of URLs and requests. Clear sample fields after local confirmation.
- Restore cart step navigation, match CSV exports to chart grouping and provide a sales table when charts are unavailable.
- Simplify page navigation, fix mobile mailbox and catalog layouts, and correct statistics and accessibility labels.

## [4.0.0-alpha.1] - 2026-11-30

- Add an experimental Bootstrap 6 Alpha 2 branch with local ES modules.
- Modernize the dark overview, analytics and project dashboards.
- Add a shared sidebar and toolbar, searchable page dialog and mobile navigation drawer.
- Migrate menus, dialogs, form controls, accordions and responsive grid classes.
- Add month/quarter sales chart grouping and a CSV export.
- Bundle Bootstrap Icons locally and replace broken glyph references.
- Improve dark theme contrast across controls, data views, alerts and dialogs.
- Publish the alpha demo, installable ZIP and setup guide as a separate release.

## [3.0.0] - 2026-11-27

- Bundle Bootstrap 5.3.9 locally and remove the unused Bootstrap 3 and Jasny scripts.
- Refine the dashboard, navigation, file uploads, and mobile tables.
- Keep ten older demo URLs available on Bootstrap 5.3.9.
- Update the documentation and its Bootstrap integrity hashes.

## [2.0.0] - 2026-02-13

Complete modernization of the original Colorlib template. Every HTML page, stylesheet, and script has been rewritten or replaced.

### Framework Upgrade

- Upgraded Bootstrap 3.3.6 to **5.3.8** (CSS + JS bundle via CDN)
- Migrated all Bootstrap 3 markup to Bootstrap 5 equivalents:
  - `col-xs-*` to `col-*`, panels to cards, `pull-left/right` to `float-start/end`
  - `data-toggle` to `data-bs-toggle`, `data-target` to `data-bs-target`
  - `btn-default` to `btn-secondary`, `btn-block` to `w-100`, `form-group` to `mb-3`
  - `help-block` to `form-text`, `control-label` to `form-label`
  - `ml-*/mr-*` to `ms-*/me-*`, `text-left/right` to `text-start/end`

### jQuery Removal

- Removed jQuery entirely — all 47 pages are now **zero-jQuery**
- Rewrote all interactivity as vanilla JavaScript in `js/main.js` (~746 lines, modular)
- Replaced 25+ jQuery plugins with modern alternatives (see Plugin Replacements below)

### Plugin Replacements

| Removed | Replaced With | Notes |
| --------- | --------- | --------- |
| jQuery + jQuery UI | Vanilla JS | `querySelector`, `classList`, `addEventListener` |
| Bootstrap 3 JS | Bootstrap 5.3.8 bundle | Includes Popper.js |
| Font Awesome 4 | Bootstrap Icons 1.13.1 | `fa fa-*` to `bi bi-*` |
| Glyphicons | Bootstrap Icons 1.13.1 | `glyphicon glyphicon-*` to `bi bi-*` |
| WOW.js + animate.css | AOS 2.3.4 | Scroll-triggered animations |
| mCustomScrollbar | SimpleBar 6.2.7 | Custom scrollbars |
| Owl Carousel v1 | Swiper 12.0.0 | Product carousel |
| Morris.js + Flot + Sparkline | ApexCharts 5.3.6 | Dashboard charts |
| Chart.js 2.6.0 | Chart.js 4.5.0 | In-place upgrade |
| FullCalendar (jQuery) | FullCalendar 6.1.20 | No jQuery dependency |
| Select2 / Chosen | Tom Select 2.4.6 | Searchable dropdowns |
| Summernote | Quill 2.0.3 | WYSIWYG editor |
| DataTables (jQuery) | Simple-DataTables 10.1.0 | No jQuery dependency |
| Bootstrap Datepicker / Flatpickr | Native HTML5 inputs | `type="date"`, `type="time"`, etc. |
| jQuery UI Slider / Ion Range | noUiSlider 15.8.1 | Range sliders |
| Spectrum colorpicker | Pickr 1.9.1 | Color picker |
| Lobibox | SweetAlert2 11.x | Toast notifications |
| metisMenu | Custom vanilla JS | Sidebar accordion nav |
| meanMenu | Custom vanilla JS | Mobile menu |
| normalize.css | Bootstrap 5 Reboot | Included in Bootstrap |

### Icon System

- Replaced Font Awesome 4 (`fa fa-*`) with Bootstrap Icons 1.13.1 (`bi bi-*`) across all 47 pages
- Replaced Glyphicons (`glyphicon glyphicon-*`) with Bootstrap Icons
- Retained custom `nalika-icon` font for template-specific icons

### New Pages

- **Kanban Board** (`kanban-board.html`) — drag-and-drop task board using SortableJS
- **Activity Timeline** (`activity-timeline.html`) — vertical activity feed
- **Calendar** (`calendar.html`) — standalone FullCalendar page (moved out of main dashboard)

### Removed Pages

- `data-maps.html` — jVectorMap dependency (jQuery-only, no viable replacement)
- `google-map.html` — requires API key, not useful as template demo
- `peity.html` — Peity charts (jQuery-only, functionality covered by ApexCharts)
- `preloader.html` — CSS preloader demo (obsolete pattern)
- `tree-view.html` — jsTree demo (jQuery-only)
- `x-editable.html` — X-Editable plugin (jQuery-only)

### Dark Theme

- Added CSS custom properties (`--nk-*`) for consistent theming
- Added `color-scheme: dark` to `.form-control` for native dark pickers
- All CDN-loaded plugins styled with dark theme overrides in `style.css`
- Sidebar avatar scales proportionally on collapse (40x40px with `object-fit: cover`)

### Images

- Replaced raster placeholder images (JPG/PNG) with lightweight SVG equivalents
- Removed all `Thumbs.db` files from tracking

### CSS Cleanup

- Deleted 40+ local vendor CSS files (all dependencies now CDN-only)
- Removed `animate.css`, `normalize.css`, `font-awesome.min.css`, `bootstrap.min.css` (local copies)
- Removed plugin-specific CSS: datepicker, summernote, chosen, select2, ionRangeSlider, metisMenu, meanmenu, owl carousel, preloader, and more
- Consolidated theme overrides into `style.css` with Bootstrap 5 compatibility section

### JavaScript

- Single entry point: `js/main.js` with modular `init*()` functions
- Guard clauses for missing elements on every page
- IntersectionObserver for counter animations (replaces CounterUp jQuery plugin)
- AOS initialized outside `DOMContentLoaded` (scripts at body bottom)

### Documentation

- Rewrote `documentation/index.html` — standalone, self-contained, no external JS dependencies
- Updated plugin table, credits, and page descriptions to reflect new stack

### Build & Deployment

- All dependencies via jsDelivr CDN — no `npm install`, no build step
- Added `.gitignore` for `.sass-cache/`, `node_modules/`, `.DS_Store`, `*.map`

## [1.0.0] - 2017

### Initial Release

- Original Colorlib template
- Bootstrap 3.3.6 + jQuery
- 51 HTML pages
- Font Awesome 4 + Glyphicons
- 25+ jQuery plugins
