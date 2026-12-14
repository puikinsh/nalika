# Nalika - Free Bootstrap Admin Dashboard Template

**Nalika** is an admin dashboard template by [Colorlib](https://colorlib.com). This alpha release uses **Bootstrap 6.0.0-alpha.2** and vanilla JavaScript. [Bootstrap 6 browser requirements](https://getbootstrap.com/docs/6.0/getting-started/browsers-devices/).

## Operations starter · alpha.25

[Try the HTTPS demo](https://nalika-demo.colorlib.com/) · [Starter ZIP](https://github.com/puikinsh/nalika/releases/download/v4.0.0-alpha.25/nalika-operations-starter.zip) · [Starter guide](starter/README.md)

Sign in with the prefilled details. Each visitor gets a separate sample workspace. Signing out or reaching 30 minutes clears the demo. Use fictional data only.

[Run the Node.js and SQLite starter](https://github.com/puikinsh/nalika/tree/v4.0.0-alpha.25/starter) to manage orders, customers, stock, support tickets and returns. Open **Support → TKT-706** to follow a partial return through receipt, restocking and an admin-issued account credit. Sign-in, invitations, access checks, sessions and history run on the server. With Node.js 24.12+, run `node starter/server.mjs --demo` and open [the local demo](http://127.0.0.1:54140/). Both sign-in fields are prefilled. The demo resets on restart. The gallery below remains a browser-only demo with independent sample data.

## Nalika 4.0.0-alpha.25

[Download ZIP](https://preview.colorlib.com/downloads/free/nalika-bootstrap-6-alpha-2.zip) · [Self-contained ZIP](https://github.com/puikinsh/nalika/releases/download/v4.0.0-alpha.25/nalika-bootstrap-6-alpha-2-local.zip) · [Release notes](https://github.com/puikinsh/nalika/releases/tag/v4.0.0-alpha.25)

Open the [workflow gallery](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/). Each card opens the real task with a separate set of sample records. Enlarge any preview to inspect the controls and open its source. Use **Reset example** to discard changes to that example in this tab.

<!-- gallery -->

| Orders and support | Customers and reports |
| --- | --- |
| [![Order fulfillment](nalika/img/examples/fulfillment-dark.png)](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/order-detail.html?id=ORD-4201&example=fulfillment)<br>**[Order fulfillment](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/order-detail.html?id=ORD-4201&example=fulfillment)** · [Source](nalika/js/workspace/insights.mjs)<br>Ship a studio monitor to Northline Studio. | [![Customer follow-up](nalika/img/examples/follow-up-dark.png)](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/customer-profile.html?id=CUS-207&example=follow-up)<br>**[Customer follow-up](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/customer-profile.html?id=CUS-207&example=follow-up)** · [Source](nalika/js/workspace/relationships.mjs)<br>Schedule a check-in with Slate Logistics. |
| [![Support triage](nalika/img/examples/triage-dark.png)](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/ticket.html?id=TKT-703&example=triage)<br>**[Support triage](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/ticket.html?id=TKT-703&example=triage)** · [Source](nalika/js/workspace/relationships.mjs)<br>Assign an export issue and start work on it. | [![Retention analysis](nalika/img/examples/retention-dark.png)](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/reports.html?report=revenue&metric=retention&example=retention)<br>**[Retention analysis](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/reports.html?report=revenue&metric=retention&example=retention)** · [Source](nalika/js/workspace/reports.mjs)<br>Compare retained accounts across two periods. |

<!-- /gallery -->

[Walkthroughs and expected results](WORKSPACES.md#workflow-gallery) · [Light gallery](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/?theme=light) · [Arabic gallery](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/?lang=ar)

### Distribution and offline use

[Build the local edition](DEPENDENCIES.md) to run all 86 dashboard pages without third-party requests. Use `npm run build` for the standard ZIP or `npm run build:local` for the self-contained ZIP. Extract into a fresh directory, start `python3 tools/preview.py` there and open [the local gallery](http://127.0.0.1:54110/). For the 10,000-order HTTP example, use `npm run preview:tables` with Node.js 22+. The hosted sample runs in the browser. [Builds and offline use](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/documentation/index.html#distribution).

`npm run test:release` builds twice, compares SHA-256 hashes, opens the extracted packages with external hosts blocked and checks user journeys. The dependency list includes setup and verification instructions.

### Languages and reading direction

Open [Arabic reports](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/reports.html?lang=ar&report=revenue), [German orders](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/orders.html?lang=de) or [English workspace home](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/workspace-home.html?lang=en). Use the globe in the toolbar to switch languages. Arabic opens right to left. You can also choose the reading direction independently.

Try saving a filtered view in Orders, then switch languages and reopen it. The same records and USD totals appear with local formatting. [Read about language settings, CSVs and tests](WORKSPACES.md#languages-and-reading-direction).

![Nalika orders with Arabic labels and right-to-left navigation](screenshots/nalika-rtl.png)

### Returns and credits

Open [ticket TKT-706](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/ticket.html?id=TKT-706). Slate Logistics wants to return one of two desk lights. Choose **Start return**, keep one unit and select **Create return**. Receive the light, restock it and issue a $78 account credit. Follow the links to the order, inventory and customer timeline. All changes stay in this browser. No refund or email is sent.

[Returns & credits](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/returns.html) · [Exceptions](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/returns.html?exceptions=1) · [Returns report](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/reports.html?report=returns&metric=issued) · [Walkthrough and tests](WORKSPACES.md#returns-and-credits)

![Nalika returns with pending receipts, account credits and exceptions](screenshots/nalika-returns.png)

### Team and access

Open [Team & access](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/team.html). Review a member, create a sample invitation and simulate acceptance. Assign a ticket to the new teammate. Use **Preview as** to compare Support and Billing on the same [customer profile](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/customer-profile.html?id=CUS-207).

[Invitations](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/team.html?tab=invitations) · [Permissions](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/team.html?tab=roles) · [Sessions](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/team.html?tab=sessions) · [Change history](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/team.html?tab=history) · [Guide](WORKSPACES.md#team-and-access)

The preview simulates roles and devices. No invitation email is sent. The optional HTTP example shows an allow or deny response for a selected role. It provides no authentication or production access control.

![Nalika team directory with role and status filters](screenshots/nalika-team.png)

### Data tables

Open the [10,000-order demo](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/orders.html?source=demo). Filter by Ready, select a page, then choose all matching orders. Uncheck a few, export the selection or review a fulfillment change. **Reset sample** restores the order book. The sample is separate from workspace data.

[Workspace orders](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/orders.html) · [Customer ownership](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/customers.html) · [Ticket assignments](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/support.html) · [Table guide and API](WORKSPACES.md#data-tables)

![Nalika Orders showing the 10,000-order demo with ten records selected](screenshots/nalika-orders.png)

### Layout builder and component recipes

Open [Layout builder](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/layout-builder.html). Choose a layout, try all three screens, then export an offline project. The [component library](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/components.html) includes five standalone recipes with copyable markup. [Read the builder guide](WORKSPACES.md#layout-builder).

![Nalika layout builder with navigation settings and live store preview](screenshots/nalika-layout-builder.png)

## Dashboard examples

Open [Store overview](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index.html) and switch from monthly sales to quarterly orders. The CSV follows both choices. Compare [Analytics](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-1.html), then move a task on the [Project dashboard](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-3.html) and check it on the [board](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-2.html).

Explore the [inbox](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/mailbox.html), [file manager](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/file-manager.html) and [article library](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/blog.html). These are browser demos. See the [walkthrough](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/documentation/index.html#classic) and [data and test notes](WORKSPACES.md#classic-dashboards).

The [component guide](WORKSPACES.md#shared-controls-and-classic-commerce) covers shared sizes, responsive behavior and browser checks.

## Light, dark and system themes

Choose from Light, Dark and System across all 86 preview pages. Dark is the default. Choose the theme icon in the header to change the palette without reloading. System follows the device setting. The preference is shared by tabs in the same browser on this site.

[Light dashboard](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/?theme=light) · [Dark dashboard](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/?theme=dark) · [System mode](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/?theme=system) · [Appearance and layout](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/appearance.html)

![Nalika store overview in light mode with revenue, orders and product sales](screenshots/nalika-light.png)

## Connected workspaces

[Open Workspace home](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/workspace-home.html) · [Download alpha.25](https://preview.colorlib.com/downloads/free/nalika-bootstrap-6-alpha-2.zip) · [Setup guide](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/documentation/)

This release includes 32 workspace routes and the classic examples. Review a [customer account](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/customer-profile.html?id=CUS-207), assign a support ticket, schedule a follow-up or compare periods in [Reports](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/reports.html). The dashboard uses fictional records and saves demo changes in your browser.

No build step is required. [Explore the workspaces and run the tests](WORKSPACES.md).

## Published demos

[Classic dashboard](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/) · [Projects](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-2.html) · [Commerce](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/commerce.html) · [CRM](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/crm.html) · [Support](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/support.html) · [SaaS & Billing](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/saas.html) · [Components](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/components.html)

### Alpha screenshots

![Nalika — Workspace home with connected dashboards and action counts](screenshots/nalika-dark-bootstrap-admin-panel.png)

![Nalika — Project dashboard with task status and sprint history](screenshots/nalika-dark-dashboard-template.png)

[Stable 5.3.9 demo](https://colorlib.com/polygon/nalika/) · [Stable ZIP](https://downloads.colorlib.com/theme/nalika.zip) · [Product page](https://nalika.colorlib.com/)

## Premium Admin Templates

Level up your next project with a premium dashboard. The templates below from [DashboardPack](https://dashboardpack.com/?utm_source=github&utm_medium=readme&utm_campaign=nalika) include dedicated support, frequent updates, and battle-tested code.

<table>
  <tr>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/tailpanel/?utm_source=github&utm_medium=readme&utm_campaign=nalika">
        <img src="screenshots/tailpanel.png" alt="TailPanel — high-performance React dashboard with Tailwind utility classes" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/tailpanel/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>TailPanel</strong></a>
      <br>
      <sub>React + TypeScript + Tailwind CSS + Vite. 9 dashboards, instant theme switching.</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/admindek-html/?utm_source=github&utm_medium=readme&utm_campaign=nalika">
        <img src="screenshots/admindek.png" alt="Admindek — data-driven Bootstrap 5 admin panel with 100+ components" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/admindek-html/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>Admindek</strong></a>
      <br>
      <sub>Bootstrap 5 + vanilla JS. 100+ components, dark/light toggle, RTL, color presets.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/adminty-html-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=nalika">
        <img src="screenshots/adminty.png" alt="Adminty — wide-ranging Bootstrap 5 admin template with 160+ screens" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/adminty-html-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>Adminty</strong></a>
      <br>
      <sub>Bootstrap 5. 160+ screens for dashboards, e-commerce, CRM, and more.</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/architectui-dashboard-html-pro/?utm_source=github&utm_medium=readme&utm_campaign=nalika">
        <img src="screenshots/architectui.png" alt="ArchitectUI — enterprise admin UI kit with 250+ reusable components" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/architectui-dashboard-html-pro/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>ArchitectUI</strong></a>
      <br>
      <sub>Bootstrap 5. 250+ reusable components, modular codebase, 9 dashboard configurations.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/kero-jquery-html-dashboard-pro/?utm_source=github&utm_medium=readme&utm_campaign=nalika">
        <img src="screenshots/kero.png" alt="Kero — clean admin interface with horizontal and vertical navigation" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/kero-jquery-html-dashboard-pro/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>Kero</strong></a>
      <br>
      <sub>Bootstrap 5 + Webpack. Horizontal and vertical nav modes, full SASS theming.</sub>
    </td>
    <td align="center" width="50%">
      <a href="https://dashboardpack.com/theme-details/cryptocurrency-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=nalika">
        <img src="screenshots/cryptocurrency.png" alt="Cryptocurrency Dashboard — Bitcoin and DeFi admin management panel" width="100%">
      </a>
      <br>
      <a href="https://dashboardpack.com/theme-details/cryptocurrency-dashboard/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>Cryptocurrency Dashboard</strong></a>
      <br>
      <sub>Bootstrap. Tailored for Bitcoin, DeFi, and ICO management applications.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <a href="https://dashboardpack.com/?utm_source=github&utm_medium=readme&utm_campaign=nalika"><strong>Shop All Premium Templates</strong></a>
</p>

## Table of Contents

- [Features](#features)
- [Quick Start](#quick-start)
- [Pages](#pages-48-main-pages)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Browser Support](#browser-support)
- [More Resources](#more-resources)
- [Authors](#authors)
- [License](#license)

## Features

### Core Features

- **Bootstrap 6 Alpha 2**: Local CSS and ES module bundle
- **Zero jQuery**: Page controls use vanilla JavaScript modules
- **Local Bootstrap**: CSS and JavaScript are in `vendor/bootstrap/6.0.0-alpha.2/`. The standard build uses optional CDN widgets.
- **No Build Step**: Serve the repository with any static web server.
- **Light, Dark and System** share a saved preference across dashboards, forms, charts and workspaces.
- **Fully Responsive**: Mobile-first design with breakpoints at 768px, 992px, and 1169px
- **Workspace navigation**: A desktop sidebar, mobile Drawer, and searchable page finder

### Dashboard & Data Visualization

- **Connected dashboards** for commerce, subscriptions, sales, support, projects and reports
- **ApexCharts**: Modern, interactive charts for dashboards
- **Chart.js 4.5**: Additional chart types (bar, line, area, rounded, sparkline, mixed)
- **FullCalendar 6**: Full-featured event calendar
- **Widgets**: Responsive metric cards and chart examples

### UI Components

- **Bootstrap Icons 1.13.1**: Vendored icon CSS and WOFF2 font

### Forms & Input

- **Tom Select**: Searchable, taggable select dropdowns
- **Quill 2.0**: Modern WYSIWYG rich text editor (zero dependencies)
- **noUiSlider**: Accessible range sliders
- **Pickr**: Color picker
- **CodeMirror**: In-browser code editor with syntax highlighting
- **Native HTML5 Inputs**: Date, time, datetime-local, month, week pickers

### Data & Layout

- **Cropper.js**: Image cropping and manipulation
- **Task board** with drag and drop and keyboard-accessible status controls
- **Dual List Box**: Transfer items between lists

## Quick start

```bash
git clone --branch bootstrap-6-alpha-2 https://github.com/puikinsh/nalika.git
cd nalika
python3 tools/preview.py
```

Open [the workspace](http://127.0.0.1:54110/nalika/workspace-home.html) or [the guide](http://127.0.0.1:54110/documentation/). Use fictional data only. This is a front-end demonstration. The new workspaces use the local modules, Bootstrap and Bootstrap Icons. Some classic examples use CDN libraries.

## Bootstrap 6 examples

These links open the live demo. See the [workspace guide](WORKSPACES.md) for connected workflows and tests.

| Category | Pages |
| --- | --- |
| **Dashboards** | [Store overview](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index.html), [Analytics](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-1.html), [Projects](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-2.html), [Project dashboard](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/index-3.html), [Statistics](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/analytics.html), [Widgets](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/widgets.html) |
| **E-commerce** | [Product List](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/product-list.html), [Product Edit](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/product-edit.html), [Product Detail](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/product-detail.html), [Product Cart](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/product-cart.html), [Product Payment](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/product-payment.html) |
| **Charts** | [Bar](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/bar-charts.html), [Line](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/line-charts.html), [Area](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/area-charts.html), [Rounded](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/rounded-chart.html), [Sparkline](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/sparkline.html), [Mixed (C3)](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/c3.html) |
| **Forms** | [Basic Elements](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/basic-form-element.html), [Advanced Elements](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/advance-form-element.html), [Password Meter](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/password-meter.html), [Multi Upload](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/multi-upload.html), [Text Editor](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/tinymc.html), [Dual List Box](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/dual-list-box.html) |
| **Tables** | [Static Table](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/static-table.html), [Data Table](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/data-table.html) |
| **UI Components** | [Accordions](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/accordion.html), [Alerts](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/alerts.html), [Buttons](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/buttons.html), [Modals](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/modals.html), [Tabs](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/tabs.html), [Notifications](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/notifications.html) |
| **Interface** | [Kanban Board](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/kanban-board.html), [Activity Timeline](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/activity-timeline.html), [Calendar](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/calendar.html), [Code Editor](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/code-editor.html), [Image Cropper](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/images-cropper.html), [PDF Viewer](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/pdf-viewer.html) |
| **Mailbox** | [Inbox](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/mailbox.html), [View Mail](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/mailbox-view.html), [Compose Mail](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/mailbox-compose.html) |
| **Miscellaneous** | [File Manager](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/file-manager.html), [Blog](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/blog.html), [Blog Details](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/blog-details.html), [404 Page](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/404.html), [500 Page](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/500.html) |
| **Auth** | [Login](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/login.html), [Register](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/register.html), [Password Recovery](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/password-recovery.html), [Lock Screen](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/lock.html) |

## Technology Stack

Bootstrap is bundled in the repository. See [the asset inventory](DEPENDENCIES.md) for standard and local builds.

| Library | Version | Purpose |
| --- | --- | --- |
| Bootstrap | 6.0.0-alpha.2 | CSS framework + ES module bundle |
| Bootstrap Icons | 1.13.1 | Icon system |
| ApexCharts | 5.3.6 | Dashboard charts |
| Chart.js | 4.5.1 | Additional charts |
| FullCalendar | 6.1.20 | Calendar |
| Tom Select | 2.4.6 | Searchable dropdowns |
| Quill | 2.0.3 | WYSIWYG editor |
| CodeMirror | 5.65.18 | Code editor |
| Cropper.js | 2.1.0 | Image cropping |
| noUiSlider | 15.8.1 | Range sliders |
| Pickr | 1.9.1 | Color picker |
| SortableJS | 1.15.6 | Dual list box and project tasks |

## Project Structure

```text
nalika/
  *.html              86 HTML routes, including three alternate URLs
  workspace.css       Workspace layout and controls
  js/workspace/       Business data, views and actions
  kit/                Layout builder, ZIP export and standalone recipes
  style.css           Classic components
  theme.css           Theme picker and light component styles
  js/theme.js         Saved preference and system setting
  js/chart-theme.js   Live chart palette updates
  shell.css           Shared toolbar, sidebar, and mobile drawer
  refresh.css         Dashboard styles
  css/main.css        Base/utility styles
  css/responsive.css  Breakpoints (768px, 992px, 1169px)
  css/nalika-icon.css Custom icon font definitions
  js/main.js          Shared classic page controls and statistics charts
  dashboards.css      Classic dashboard panels, metrics and responsive tables
  js/dashboards.js    Store, analytics and project dashboards
  examples.css        Inbox, file manager and blog layouts
  js/examples.js      Local demo interactions for mail, files and articles
  fonts/              Original template font assets
  img/                SVG placeholders organized by feature
  pdf/                Sample PDF for viewer page
documentation/        Template guide
vendor/bootstrap/     Versioned Bootstrap CSS and JS
vendor/bootstrap-icons/  Local stylesheet and icon font
```

**Documentation:** [View the alpha guide](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/documentation/)

## Architecture

- **No jQuery** — native JavaScript modules handle interaction.
- **Bundled Bootstrap** — the HTML loads CSS and JavaScript from `vendor/bootstrap/6.0.0-alpha.2/`.
- **Dark theme** — `shell.css` sets the page, rail and panel colors with `--nk-page`, `--nk-rail` and `--nk-surface`.
- **Shared sidebar and toolbar** — edit `tools/navigation.json` or the shell partials, then run `python3 tools/sync-shell.py`. Run it with `--check` to verify the checked-in HTML.
- **Bootstrap 6 components** — menus use Menu, overlays use native Dialog and Drawer, and accordions use `details`.
- **Page modules** — see the [classic dashboard guide](WORKSPACES.md#classic-dashboards) for data sources, exports and browser tests.
- **Common page structure** — static sidebar, toolbar, and main content with shared behavior in `nalika/js/shell.js`.

## Browser Support

This branch follows Bootstrap Alpha 2’s browser floor. Use Chrome or Edge 138+, Firefox 147+, or Safari 26+ on iOS or macOS.

## More Resources

- [Bootstrap Admin Dashboards](https://colorlib.com/wp/free-bootstrap-admin-dashboard-templates/) - Collection of Bootstrap admin templates
- [Angular Dashboards](https://colorlib.com/wp/angularjs-admin-templates/) - Angular-based admin templates
- [Free Admin Dashboards](https://colorlib.com/wp/free-html5-admin-dashboard-templates/) - Free HTML5 admin templates
- [Website Templates](https://colorlib.com/wp/templates/) - Various website templates
- [WordPress Themes](https://colorlib.com/wp/free-wordpress-themes/) - Free WordPress themes

## Authors

Created and maintained by [Colorlib](https://colorlib.com)

## License

Nalika is licensed under the [MIT License](LICENSE.md). You may use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the final products. Attribution to [Colorlib](https://colorlib.com) as the original author is required.
