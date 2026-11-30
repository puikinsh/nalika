# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Nalika is a Colorlib dark-design Bootstrap admin dashboard template (MIT license). It contains 48 main HTML pages and ten compatibility routes covering dashboards, e-commerce, forms, charts, tables, mailbox, auth pages, and error pages. Uses bundled Bootstrap 6 Alpha 2 and vanilla JavaScript.

## Repository Structure

```
nalika/                    # All template files live here (not repo root)
├── *.html (58 routes)      # Dashboard pages, forms, charts, UI components
├── css/                   # Theme CSS and feature styles
├── js/main.js             # Central vanilla JS init (~440 lines, modular)
├── js/                    # Page-specific JavaScript
├── fonts/                 # Original template font assets
├── img/                   # Images by feature (blog, products, etc.)
├── style.css              # Main theme stylesheet (dark theme + BS5 compat)
└── pdf/
documentation/             # Template guide
vendor/bootstrap/          # Bundled Bootstrap CSS and JS
```

Serve the repository root and open `nalika/index.html`. Bootstrap is served from `vendor/bootstrap/6.0.0-alpha.2/`.

## Current Technology Stack (2026)

Bootstrap is bundled locally. Optional widget libraries load from a CDN.

|Library|Version|Purpose|
|---|---|---|
|Bootstrap|6.0.0-alpha.2|CSS framework + ES module bundle|
|Bootstrap Icons|1.13.1|Icon system (replaced Font Awesome + Glyphicons)|
|AOS|2.3.4|Scroll animations (replaced WOW.js + animate.css)|
|SimpleBar|6.2.7|Custom scrollbars (replaced mCustomScrollbar)|
|Swiper|12.0.0|Carousel (replaced Owl Carousel v1)|
|ApexCharts|5.3.6|Charts (replaced Morris.js, Flot, Sparkline)|
|Chart.js|4.5.0|Charts (upgraded from 2.6.0)|
|FullCalendar|6.1.20|Calendar (upgraded, no jQuery needed)|
|Tom Select|2.4.6|Dropdowns (replaced Select2/Chosen)|
|Quill|2.0.3|WYSIWYG editor (replaced Summernote, zero jQuery dependency)|
|Dropzone|5.9.3|File uploads|
|Simple-DataTables|10.1.0|Data tables (replaced DataTables, no jQuery)|
|CodeMirror|5.65.18|Code editor|
|Cropper.js|2.1.0|Image cropping|
|noUiSlider|15.8.1|Range sliders (replaced jQuery UI/Ion Range)|
|Pickr|1.9.1|Color picker (replaced Spectrum)|
|SortableJS|1.15.6|Drag & drop|
|SweetAlert2|11.x|Notifications (replaced Lobibox)|

## Architecture Notes

- **No jQuery** — all JavaScript is vanilla JS in `js/main.js`.
- **Bundled Bootstrap** — pages load the 6.0.0-alpha.2 stylesheet and JavaScript from `vendor/bootstrap/`.
- **Dark theme** uses background `#152036` (main) and `#1b2a47` (sidebar). Bootstrap 6 compatibility overrides are appended to `style.css`.
- **Sidebar** is 228px wide on desktop, with a drawer on mobile. Static shell markup is generated with `python3 tools/sync-shell.py`. Drawer and toolbar behavior is in `js/shell.js`.
- **Common page structure:** shared sidebar and toolbar around `#main-content`.
- **Bootstrap 6 data attributes** used throughout: `data-bs-toggle`, `data-bs-target`.
- **Icons:** Bootstrap Icons (`bi bi-*`) from the local `vendor/bootstrap-icons/1.13.1/` stylesheet and WOFF2 font.
- **AOS initialization** is called outside `DOMContentLoaded` (scripts are at body bottom).

## Key Files

- `nalika/js/main.js` — Central vanilla JS init (~440 lines). Initializes: Bootstrap tooltips/popovers, sidebar toggle, sidebar nav (replaces metisMenu), mobile menu, sticky header, scroll-to-top, counters (IntersectionObserver), SimpleBar scrollbars, AOS, Swiper carousel, noUiSlider price slider, FullCalendar, ApexCharts dashboard charts.
- `nalika/style.css` — Main theme styles + dark theme compatibility overrides at bottom.
- `nalika/css/responsive.css` — Breakpoints at 768px, 992px, 1169px.
- `nalika/css/main.css` — Base/utility styles.
- `nalika/index.html` — Primary dashboard (ApexCharts, FullCalendar, Swiper carousel).

## Migration Notes

- Use Alpha 2 responsive prefixes, such as `md:col-6` and `lg:d-none`.
- Use Menu for popups and native Dialog and Drawer for overlays.
- Import component APIs from the vendored Bootstrap ES module bundle.
- Regenerate the checked-in navigation and toolbar with `python3 tools/sync-shell.py`.
