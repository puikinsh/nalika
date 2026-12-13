# Nalika 4.0.0-alpha.13 workspace rebuild

This branch reconstructs the missing workspaces using surviving dashboard screenshots, navigation references and described workflows. It starts at the published `v4.0.0-alpha.1.1` maintenance release. It does not contain the historical alpha.13 commit, its original sample data or any user's saved browser state. Individual records, layout details and route names may differ from that build.

## Run locally

Clone the [workspace branch](https://github.com/puikinsh/nalika/tree/workspaces-alpha-13). In its root run `python3 tools/preview.py`. Open [Workspace home](http://127.0.0.1:54110/nalika/workspace-home.html). The preview serves public files on loopback. Another static server can serve the project root if it maps `.mjs` to a JavaScript MIME type. Use localhost or HTTPS for the clipboard and random UUID APIs.

## Try a workflow

| Start | What to try |
| --- | --- |
| [Home](http://127.0.0.1:54110/nalika/workspace-home.html) | Open an area or use Ctrl/⌘ K to find a page or record. Try CUS-207. |
| [Commerce](http://127.0.0.1:54110/nalika/commerce.html) | Filter dates and channels, export orders, fulfill a ready order, adjust stock. Quantities are reserved before shipment. Cancelling returns units to inventory. |
| [Billing](http://127.0.0.1:54110/nalika/saas.html) | Review monthly recurring revenue, change a subscription's plan or seat count, print an invoice, record a local team invitation. The chart applies current plan prices to historical month-end membership. Existing invoices keep the original price. |
| [Customer profile](http://127.0.0.1:54110/nalika/customer-profile.html?id=CUS-207) | Review invoices, assign ticket TKT-706, create a follow-up, then complete it in CRM. |
| [CRM](http://127.0.0.1:54110/nalika/crm.html) | Search by deal, company or contact. Drag between stages or use the stage selector. Review the same data in list view. |
| [Projects](http://127.0.0.1:54110/nalika/index-2.html) | Move tasks and change due dates on the board. Review workload and the weekly project calendar. The separate Events calendar is the original FullCalendar example. |
| [Support](http://127.0.0.1:54110/nalika/support.html) | Filter by assignee or priority, open a ticket, add a sample reply, resolve it and check the customer's profile. |
| [Orders](http://127.0.0.1:54110/nalika/orders.html) | Sort a column, apply column filters, hide a column and save a named view. Orders, Customers and Support use the same table module. Filters, layout and sorting live in the URL. The saved views dropdown restores them on a later visit. Table exports include the identifying ID and selected columns for all filtered rows across pages. |
| [Inbox](http://127.0.0.1:54110/nalika/action-inbox.html) | Review unassigned urgent support, overdue CRM tasks and low stock. Mark an item read or snooze it for one hour. Correcting its underlying record removes the alert. |
| [Activity](http://127.0.0.1:54110/nalika/activity-center.html) | Filter local changes by scope or follow a record link. Clearing activity hides prior entries while keeping the edits. |
| [Toolkit](http://127.0.0.1:54110/nalika/components.html) | Inspect and copy markup from 25 examples. Use the starter page as the shell. Interactive samples require the associated JavaScript. |
| [Appearance](http://127.0.0.1:54110/nalika/appearance.html) | Set theme, table density and desktop sidebar preferences for workspace pages. Classic examples retain their original dark theme. |

## Reports

[Reports](http://127.0.0.1:54110/nalika/reports.html) shares inclusive UTC dates across three tabs. Choose a 7, 14, 30, 45 or 90 day preset or enter both dates. The previous window ends the day before the selected start and has the same length. Select a metric, then a period. The export uses that exact selection and has only a header when the selection is empty. Follow a row to its record or share the URL to preserve the selection. Sharing a URL does not transfer local edits.

- Fulfillment uses order placement dates and present fulfillment status. Cancelled orders are included in placed counts and excluded from Commerce net sales.
- Revenue uses invoice issue dates and current payment status. Paid shows the value of those invoices marked paid, regardless of payment date.
- Retention divides retained paid accounts by the paid cohort active just before the first day. Start-day cancellations count as churn. Trials and accounts starting during the range are excluded from the cohort. The retention detail lists retained accounts. No cohort produces no percentage.
- Support uses the opening date and current state. Urgent tickets can also be resolved. These categories overlap.

## Storage and source

The screens are front-end examples with fictional data. No email, payments or account invitations are sent. Use fictional information only. The first visit anchors sample dates. Each record edit is persisted under its own key prefixed by `nalika.workspaces.v13.` on this origin. There is no backend synchronization or authentication. The log shows action summaries. Message text remains in browser storage until reset. [Reset demo data](http://127.0.0.1:54110/nalika/workspace-settings.html) clears this demo's edits and preferences.

The checked-in HTML is served directly. Edit `tools/navigation.json` and the two shell templates, then run `python3 tools/sync-shell.py` to regenerate the sidebar and toolbar. Workspace modules live under `nalika/js/workspace/`. The data and comparisons are in `model.mjs`, `store.mjs` and `reports.mjs`. Rendering and actions start in `app.mjs`. Styles live in `nalika/workspace.css` and the shared `nalika/shell.css`.

## Repeat the checks

Use Node 22 or later, Python 3 and the locked Playwright development dependency. Start the preview server in another terminal on its default port. Tests use isolated browser contexts.

```sh
python3 tools/sync-shell.py --check
npm ci
npx playwright install chromium webkit
npm test
npm run test:browser
```

The layout sweep covers the 31 workspace routes at 320, 390, 768, 1024, 1280 and 1440 pixels. Regression checks cover 10 classic pages at eight widths, plus login and payment form submission. The journey suite exercises connected records, saved views, exports and cross-tab refresh at 390 and 1440 pixels in each engine.

## Recovery

The source of record for this rebuild is the GitHub branch `workspaces-alpha-13`. The two published fixes remain on `master` and `bootstrap-6-alpha-2` with release tags `v3.0.1` and `v4.0.0-alpha.1.1`. Restore any of these with `git clone --branch <branch-or-tag> https://github.com/puikinsh/nalika.git` into a persistent project directory. Keep follow-on work in commits on a pushed branch. Check that `git rev-parse HEAD` matches the branch hash shown by `git ls-remote origin refs/heads/workspaces-alpha-13` after pushing.
