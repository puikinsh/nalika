# Nalika 4.0.0-alpha.25

The `bootstrap-6-alpha-2` branch includes a workflow gallery, a reproducible local asset build, Arabic and German localization, product returns, team management, data tables, the layout builder and standalone recipes. [Open the live gallery](https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/) · [Release and checksums](https://github.com/puikinsh/nalika/releases/tag/v4.0.0-alpha.25)

Alpha.16 connects the refreshed dashboards to the task board, orders and sample catalog. Alpha.15 brought consistent controls and responsive layouts to the light and dark themes introduced in alpha.14. Both releases build on the alpha.13 workspace rebuild. That rebuild reconstructed the missing workspaces using surviving dashboard screenshots, navigation references and described workflows. It started at the published `v4.0.0-alpha.1.1` maintenance release. It does not contain the historical alpha.13 commit, its original sample data or any user's saved browser state. Individual records, layout details and route names may differ from that build.

## Operations starter

[Try the isolated demo](https://nalika-demo.colorlib.com/) or follow the [Node.js and SQLite setup](starter/README.md). Both main downloads include the starter. Its server manages orders, customers, stock, support, returns and internal credits separately from the browser gallery. In the hosted demo each sign-in gets a fresh 30-minute workspace. Invitations and password changes require the private starter.

## Run locally

Run `npm run preview:tables` with Node.js 22+ for the HTTP example or `python3 tools/preview.py` for a static preview from the repository root and open [Workspace home](http://127.0.0.1:54110/nalika/workspace-home.html). Serve the complete project over HTTP so the ES modules and shared styles can load.

## Workflow gallery

Start `npm run preview:gallery` and open [the gallery](http://127.0.0.1:54110/) or use the gallery links on Store overview and Workspace home. The expand button opens an English screenshot in the selected theme. Use the arrows, keyboard or Escape. Each card opens its task directly. [Read the guide](http://127.0.0.1:54110/documentation/index.html#examples).

| Task | Action | Expected result | Source |
| --- | --- | --- | --- |
| [Order fulfillment](http://127.0.0.1:54110/nalika/order-detail.html?id=ORD-4201&example=fulfillment) | Update ORD-4201 to Fulfilled. | The order becomes eligible for a return. | [Order details](nalika/js/workspace/insights.mjs) |
| [Customer follow-up](http://127.0.0.1:54110/nalika/customer-profile.html?id=CUS-207&example=follow-up) | Set a next step, owner and due date. | The Slate Logistics profile shows a new follow-up. | [CRM](nalika/js/workspace/relationships.mjs) |
| [Support triage](http://127.0.0.1:54110/nalika/ticket.html?id=TKT-703&example=triage) | Assign TKT-703 and set In progress. | The ticket retains the new owner and status. | [Support](nalika/js/workspace/relationships.mjs) |
| [Retention analysis](http://127.0.0.1:54110/nalika/reports.html?report=revenue&metric=retention&example=retention) | Compare retention and choose Previous period. | The table and CSV contain that period’s accounts. | [Calculations](nalika/js/workspace/reports.mjs) and [report UI](nalika/js/workspace/insights.mjs) |

**Reset example** asks before discarding only the current example in this tab. Gallery progress survives reloads. Ordinary links outside the exercise open normal workspace records. The four session storage prefixes `nalika.examples.v1.<key>.` are separate from regular records and the normal role preview. Without storage the exercise works in memory until navigation. Theme and language remain global preferences. No transaction or email is sent.

The [definitions](nalika/js/workspace/examples.mjs) supply the links and success conditions. After edits run `npm run sync:gallery`. Recreate the 16 screenshots using `npm run capture:gallery` with the preview running and Playwright Chromium installed. Desktop previews use the main task panels and phone enlargements use the responsive forms. Run `npm run test:gallery` with Chromium and WebKit installed. Set `BASE` to a loopback URL ending in `/nalika/` to change ports. The release suite checks both extracted editions.

## Distribution

[Build and test both editions](DEPENDENCIES.md). To check a package, start the HTTP server in a freshly extracted directory. The standard edition uses optional remote widgets. The bundled edition includes local libraries and native SVG dashboard charts. Both editions keep saved views, reports, support, inventory, credits and permissions in the same workspace model. Serve them on separate ports when comparing demo state.

## Languages and reading direction

Start `npm run preview:locale` and open [Arabic reports](http://127.0.0.1:54110/nalika/reports.html?lang=ar&report=revenue), [German orders](http://127.0.0.1:54110/nalika/orders.html?lang=de) or [English home](http://127.0.0.1:54110/nalika/workspace-home.html?lang=en).

1. Choose the globe in the toolbar. Compare the sample date and amount under each language. Automatic direction follows the language. Choose left to right or right to left to test the other layout. Save work before applying because the page reloads. Escape dismisses the picker and returns focus to the button.
2. Open Orders, choose Fulfilled, sort by total, hide a column and save the view. Switch languages. Reopen the view and compare order IDs, totals and the exported file. Try entering `جاهز` in the search box for Ready orders. Status filters and saved views keep their original data values. The large demo uses the same display rules.
3. In Reports, choose the same start and end dates, metric and comparison period in both languages. The two exports should be identical. CSV headers, IDs, numeric values and ISO dates stay stable for spreadsheets and scripts. All amounts are USD. Switching language changes how an amount is printed and performs no exchange-rate conversion.

### How it works

The page sets `lang` and `dir` on the root before loading styles. It reads `nalika.locale.v1` from browser storage. A link can specify `lang=en`, `lang=de` or `lang=ar` and an optional `direction=auto`, `direction=ltr` or `direction=rtl`. A language link without a direction selects Automatic. The page consumes these parameters once. Keep `dir=asc` and `dir=desc` for table sorting. If browser storage is blocked, use a language link to start the preview.

`nalika/js/locale.js` uses `Intl` for US English, German for Germany and Arabic for Egypt. Calendar days use the Gregorian calendar and UTC so a date cannot cross midnight when the viewer changes time zones. Activity timestamps use the browser's local time zone. Native date controls may show the system format during editing. Charts keep time in chronological order.

Add labels in `nalika/js/messages.js`. Each English label maps to a pair of German and Arabic strings. Use `{0}` and `{1}` for changing values. The shared helper handles static labels, accessible names and text inserted after rendering. Use `NalikaLocale.t('Orders')` for chart labels, `NalikaLocale.money(amount, 2)` for amounts with cents, and `NalikaLocale.date(iso)` for calendar days. Apply `translate="no"` to user content and `dir="auto"` to mixed-language notes. Use CSS logical properties for new layout rules and keep overrides in `nalika/locale.css`.

The developer guide is in English. Example articles, record names, code, third-party controls and some sample content retain their original wording. The translations target interface labels and data presentation.

### Tests

Run `npm test` to verify locale selection, placeholder consistency, ISO dates, formatting and page coverage. Install the Playwright browsers and run `npm run test:locale` with the local preview running. Set `BASE` to another preview URL ending in `/nalika/` if needed. Set `STATIC_BASE` to a static preview for the narrow-screen fallback journey. The classic table checks exercise native ascending and descending price, date and total sorting in each language. The tests cover saved columns and sorting, both report periods, CSV contents, localized search, direction overrides, drawers, focus and a return completed across three languages.

## Returns and credits

The connected demo uses the workspace order book. The standalone 10,000-order table and classic cart have independent data. Start `npm run preview:returns` or use the static server above. Use a fresh browser profile for the opening numbers below.

### Return a single desk light

1. Open [ticket TKT-706](http://127.0.0.1:54110/nalika/ticket.html?id=TKT-706). The linked [order ORD-4183](http://127.0.0.1:54110/nalika/order-detail.html?id=ORD-4183) contains two desk lights for $156. Choose **Start return**, keep one unit and select **Create return**. The requested unit is reserved immediately. Available stock stays at 38.
2. On the case, select **Receive items**. Choose **Restock** and confirm the projected change to 39. The [SKU-108 receipt](http://127.0.0.1:54110/nalika/inventory.html?id=SKU-108) now links back to the case. **Write off** records the quantity without adding units to sellable stock. Use separate cases for different dispositions.
3. Choose **Issue credit** and confirm $78. The [customer timeline](http://127.0.0.1:54110/nalika/customer-profile.html?id=CUS-207#customer-credits) shows a single credit and the [Activity center](http://127.0.0.1:54110/nalika/activity-center.html?scope=returns) links each step back to the case. Use **Review ticket** to reply or resolve the ticket separately. A credit never sends money or email, changes an invoice or updates subscription revenue.
4. Reload. The receipt and credit cannot be posted a second time. The order has one eligible unit left. Search for `RET-4183-1` in [Returns & credits](http://127.0.0.1:54110/nalika/returns.html) and export the result. Check that Restocked is 1, Written off is 0 and Credited USD is 78. The full requested value of an open or declined case is separate from the amount credited.

### Cases, exceptions and permissions

Start from an unresolved ticket, a fulfilled order or **New return**. Choose an eligible order and an open ticket for the same customer or let the demo create a linked ticket. An existing order link must match. Declining a request before receipt releases the units. Open, received and credited returns all count against the remaining quantity.

[Exceptions](http://127.0.0.1:54110/nalika/returns.html?exceptions=1) includes flagged cases, requests still awaiting receipt after seven days and unissued credits two days after receipt. A manual flag pauses receiving and crediting. Clearing it restores the next action. An overdue case stays visible until its stage changes. The shortcut on [Store overview](http://127.0.0.1:54110/nalika/index.html) shows the current count.

By default, Support opens or declines requests, Member records inventory decisions and Billing posts account credits. Each can flag or clear issues. The roles follow the configurable ticket, order and billing permissions. Admin can complete every step. Viewer can inspect and export. These are simulated permissions on local example data.

### Implementation and recovery

`return-model.mjs` validates each transition, calculates available units and applies the stock or credit effect. `store.mjs` saves a single event per action. Case IDs are derived from the order and next case number. Each later step checks the expected case revision, including when a second tab submits an old dialog. The browser uses Web Locks where available. Loading the demo replays accepted events and skips duplicates. `returns.mjs` renders the related panels, queue, case, dialogs and CSV. The presentation rules are in `nalika/returns.css`.

The credit balance is the sum of issued demo credits. There is no redemption or payment integration. A deployed store would need a server-side transaction, access checks and persistent idempotency keys. [Reset demo data](http://127.0.0.1:54110/nalika/workspace-settings.html) restores the initial orders, receipts and credits along with the other workspace samples.

Run `npm test` and, with the preview open, `npm run test:returns`. Set `BASE` to the server's `/nalika/` URL for a custom port. The browser suite tests both entry points, stale tabs, storage failure, issue handling, partial quantities, inventory decisions, profile links, permissions and both report periods in Chromium and WebKit.

## Team and access

Start `npm run preview:access` and open [Team & access](http://127.0.0.1:54110/nalika/team.html). The same Node server runs the table example. Use fictional names and addresses. All edits to workspace records persist in this browser on this origin. A role preview follows the current tab through the connected workspaces and remains selected across reloads while session storage is available.

### Try the flows

1. **Members.** Search by name or address and filter by role or status. Open a row to inspect access and recent changes. Change a role, suspend the member or restore access. Aigars Silkalns is the fixed demo administrator. A suspended teammate remains on existing records and leaves the list of available assignees. Active members can receive assignments regardless of the role used for the preview.
2. **[Invitations](http://127.0.0.1:54110/nalika/team.html?tab=invitations).** Create a sample invitation. Open the row to reset the seven-day expiry, revoke it, review its history or simulate acceptance. Expired and revoked invitations can be renewed. Duplicate addresses are checked without regard to case. Accepted invitations keep the original role in their history. The display name must be unique because assignment fields in this demo store names. Open [Support](http://127.0.0.1:54110/nalika/support.html) to assign a ticket to the new teammate.
3. **[Permissions](http://127.0.0.1:54110/nalika/team.html?tab=roles).** Select **Edit role** to change the permissions of Support, Billing or Member. Use **Preview as** to try their controls. On narrow screens each role expands into an action list. Exit preview to return to Admin. Changing roles does not impersonate a person. Edits made during a preview affect the same local sample records.
4. **[Sessions](http://127.0.0.1:54110/nalika/team.html?tab=sessions).** Use the account menu shortcut or Workspace settings. Sign out a single sample device or all other sessions. The current browser is protected. The locations and devices are examples and no actual session is terminated.
5. **[History](http://127.0.0.1:54110/nalika/team.html?tab=history).** Search by person, address or action. Select Members, Invitations, Permissions or Sessions. Opening a subject shows its history. Clearing the Activity center leaves this record history intact. Resetting the workspace clears the local edits and restores the sample records and initial history. A stale form reports a conflict if another tab changed the same record first.

### Default preview roles

| Role | Editable workspace records |
| --- | --- |
| Admin | All connected records, roles, membership and workspace reset |
| Support | Ticket details, assignment, replies and return requests |
| Billing | Invoices, plans, seats and return credits |
| Member | Customer ownership, sales, follow-ups, orders, stock, return receipts and tasks |
| Viewer | Read-only records, filters and exports |

All roles except Viewer can end other sample sessions. Personal preferences, saved filters and inbox flags are local UI controls. Try [a customer with support and billing records](http://127.0.0.1:54110/nalika/customer-profile.html?id=CUS-207) in Support, Billing and Viewer modes. The preview affects individual record actions and bulk operations. Standalone examples such as the layout builder use independent data.

### Scope of the simulation

Use **Run check** under Permissions. The loopback server accepts a same-origin JSON `POST /__nalika/invitations/check` with a simulated role, for example `{"role":"Support"}`. It returns 403 for a restricted invitation request and 200 for Admin. It receives no email or credentials and creates no invitation. Static hosting evaluates the same example locally and labels the result **Browser simulation**.

The server accepts the selected role for demonstration. The local change log can be modified or cleared, and the sample devices are fictional. There is no authenticated identity, production authorization, immutable audit log, email delivery or connection to a session provider. Keep the example on loopback. A real integration must supply its own trusted identity, permissions and persistence.

`access-model.mjs` contains the demo policy and lifecycle rules. `team.mjs` renders the directory, drawers and tabs. `store.mjs` replays the workspace changes and imports invitations saved by previous versions. The styling lives in `nalika/team.css`. With Playwright installed, run `npm test` and `npm run test:access` while the Node demo is running. Set `BASE` to the Node server's `/nalika/` URL to change ports. The optional `STATIC_BASE` points to another static server for the fallback tests.

## Data tables

Open [Orders](http://127.0.0.1:54110/nalika/orders.html), [Customers](http://127.0.0.1:54110/nalika/customers.html) or [Support](http://127.0.0.1:54110/nalika/support.html). Workspace changes use the same local activity log as individual record edits. Check the linked customer profile after reassigning a ticket.

1. Pick a status or enter a keyword. Open **Column filters** to narrow results by other fields. Use ISO dates such as `2026-12` to match a month. Sort with the column headings or the mobile sort menu.
2. Choose 10, 25, 50 or 100 rows per page. For more than seven pages, type a page number and choose **Go**. **Columns** controls the visible fields. **Save view** stores filters, sort order, columns, page size and order source in this browser. Reusing the name replaces that view. Restoring it starts on page one. The selection is temporary.
3. Select individual rows, a page, or all results in the current filter. Uncheck any exceptions. The selection survives sorting, page changes, changing page size and hiding columns. Changing the filters or source clears it.
4. **Export CSV** includes all filtered rows. **Export selected** includes just the selection across pages. Both follow the sort order and include the record ID plus visible fields. Dates use ISO format and totals are numeric.
5. Review the eligible count, exceptions and example IDs, then confirm. Processing orders can become Ready and Ready orders can become Fulfilled. Customer ownership skips churned accounts. Ticket assignment skips resolved tickets. Assignments that already match are skipped. Status or owner conflicts and failed writes are listed by ID. Successful updates remain in place.

### Separate order sample

Open the [10,000-order demo](http://127.0.0.1:54110/nalika/orders.html?source=demo) or choose **10K demo** in Orders. Open an ID for sample details. Try filtering by Ready, selecting all matches and excluding one before fulfilling the rest. The Ready filter should return that one order. **Reset sample** restores all 10,000 sample orders. Workspace orders, reports and activity stay separate.

- **HTTP demo** uses `node tools/table-preview.mjs` on 127.0.0.1. Pass a different port with `npm run preview:tables -- 54128`. The sample server holds up to 16 sessions in memory. Tab session storage keeps the demo ID through reloads when available. Reset, eviction or a server restart clears edits.
- **Browser demo** uses the same query and bulk operations locally on ordinary static hosting. Reloading or leaving the page discards sample edits. Saved views can restore the query later.
- This example uses synthetic data. The local server has no accounts, durable database or authorization layer. Keep it on loopback. A production integration needs authenticated requests, record-level authorization, durable operation receipts and atomic checks at write time.

### Source interface and checks

`nalika/js/workspace/data-grid.mjs` renders all three tables. `grid-source.mjs` connects the workspace and optional HTTP demo. `grid-model.mjs` supplies the shared query and update logic. The loopback server advertises `X-Nalika-Orders: 1` on the Orders page and accepts same-origin JSON POST requests at `/__nalika/orders`. The client supplies a session UUID and an `op`. A typical page request looks like this.

```json
{"session":"52881c22-44a7-45bc-a397-b6a479e55fbe","op":"page","q":{"status":"Ready","sort":"total","dir":"desc","p":"1","size":"25","hide":"channel"}}
```

| Operation | Input and result |
| --- | --- |
| `page` | String-valued `q` fields match URL parameters. Returns `rows`, `total`, `page`, `pages`, `start` and `size`. |
| `export` | Pass `q` and optional `selection`. Returns CSV `text` and `count`. |
| `preview` | Pass `q`, `target` and `selection`. A selection of `{"all":false,"ids":["DEMO-20000"]}` includes the ID. With `all:true`, listed IDs are exclusions. Returns a review token, counts and example IDs. |
| `apply` | Pass the token and numeric `offset` starting at 0. Follow `next` until the eligible count is reached. Each batch checks up to 250 reviewed records and returns `updated` and `failures`. Retry the same token and offset after a lost response. Reviews last five minutes and the latest eight are retained per source. Reopen review after expiry. |
| `reset` | Replaces the sample session with its starting state. |

Run `npm ci` and `npx playwright install chromium webkit` once. Run `npm test` for the data model. With `npm run preview:tables` running, use `npm run test:tables` for the browser checks. Set `BASE` to another HTTP demo URL ending in `/nalika/` if needed. Set `STATIC_BASE` to a second static server's `/nalika/` URL to add the narrow-screen fallback journey.

## Layout builder

1. Open [Layout builder](http://127.0.0.1:54110/nalika/layout-builder.html) from Toolkit. Switch between sidebar and horizontal navigation. Choose the project’s color mode, accent, corner style, width and spacing. The moon or sun in the outer header changes the editor theme independently.
2. Use the page selector to preview Store overview, Orders or Settings. The width controls fit the available space or cap the preview at 768 and 390 pixels. On a narrow device, open Customize to edit settings. The expand control hides the surrounding editor.
3. Save JSON downloads the current choices. Import JSON validates all six settings before applying them. The draft key is `nalika.workspaces.v13.builder`. Reset restores the default layout. Clearing workspace demo data also clears the stored draft. Options still work if storage is blocked.
4. Choose **Export project**, extract `nalika-starter.zip` and open `index.html` directly. The ZIP includes the three working pages, a blank `starter.html`, five HTML fragments under `recipes/`, Bootstrap CSS, `kit.css`, `theme.css`, `kit.js`, `settings.json`, a readme and licenses. No package install is required. The sample data is local and is independent of the connected workspace. Export captures design settings. Sample edits in the preview are temporary.
5. Inspect a block in [Component library](http://127.0.0.1:54110/nalika/components.html). Choose View code, copy the HTML and paste it into the main element of the exported starter. For dynamic inserts, call `NalikaKit.mount(container)` on the parent. The 25 workspace examples below the gallery use the full application.

| Standalone example | How to check it |
| --- | --- |
| Filter bar | Enter a name, filter by status and clear the filters. Choose Loading, Empty or Error to inspect alternatives. |
| Responsive table | Sort by amount. Use the keyboard to scroll the table within its frame. Try again restores the rows after a simulated error. |
| Edit dialog | Change an order’s status and save. Escape cancels the edit and returns focus to the trigger. |
| Date range | Enter an end date earlier than the start date. Correct it and confirm the inclusive day count. Listen for `kit:range` to receive both dates. |
| Revenue chart | Choose View data and compare the underlying table with the CSV from Store overview. With JavaScript off the table remains visible. |

The templates and settings schema live in `nalika/kit/project.mjs`. The editor and component catalog render the same templates in isolated frames. The exported runtime is `kit.js`. ZIP creation in `archive.mjs` runs in the browser. Serve all of `nalika/kit` and the bundled Bootstrap CSS when deploying the editor. Keep the two MIT notices in `kit/licenses.txt` synchronized with the upstream licenses.

Run `npm run test:builder` with the local preview running. This extracts the browser downloads into temporary folders, verifies file integrity, opens the pages with networking blocked and tests two copies of every recipe. Set `BASE` to another preview URL ending in `/nalika/` to use a different local port.

## Shared controls and classic commerce

`shell.css` defines the geometry and theme tokens. Load `components.css` after `theme.css`. At the default root font size, use 42 px for regular inputs, selects and actions, 8 px corners for controls, 10 px for inset surfaces and 14 px for panels. Input groups share a border and keep only their outer corners rounded. Textareas use their declared rows. Status pills, avatars and deliberate button examples have their own shapes.

When adding a form, connect each label to the active field and check the rendered plugin controls too. Check 320, 390, 768, 1024 and 1440 px in both themes. Resize the containing panel as well as the window. Verify dropdown height in WebKit, keyboard access, visible focus, button alignment, internal corners and the last line of the footer.

- [Products](http://127.0.0.1:54110/nalika/product-list.html) has a searchable, editable sample catalog. Add a product, select a picture, save and try removing and restoring a row. Its session key is `nalika.catalog.v1`.
- [Product detail](http://127.0.0.1:54110/nalika/product-detail.html) and [Cart](http://127.0.0.1:54110/nalika/product-cart.html) use a separate fixed price list. The session key `nalika.demo-cart.v1` contains only item IDs and quantities. A new session starts with nine sample units totaling $140. Add a finish, edit an amount, remove and undo. Empty the cart to restore the seed items.
- Use only fictional information. The classic demos do not process payments or create orders. Closing the tab ends the session. These examples are independent of the connected workspace records.

## Classic dashboards

- [Store overview](http://127.0.0.1:54110/nalika/index.html) uses a sample year for its totals, trend lines, sales and order charts. Choose Sales or Orders, then Monthly or Quarterly. Export CSV uses the active selection. With the chart CDN blocked the same values appear in a table. Recent orders link to the connected workspace. Top products ranks the session catalog by gross sales.
- [Analytics](http://127.0.0.1:54110/nalika/index-1.html) shows an example of December traffic, yearly audience trends and monitoring. [Statistics](http://127.0.0.1:54110/nalika/analytics.html) and [Widgets](http://127.0.0.1:54110/nalika/widgets.html) demonstrate individual dashboard components with separate sample values.
- [Project dashboard](http://127.0.0.1:54110/nalika/index-3.html) uses the task board and project calendar records. Drag a task by its handle or use its status menu. The two sprint charts are historical illustrations.
- [Inbox](http://127.0.0.1:54110/nalika/mailbox.html) stores only read, starred and trash flags in session storage. Composed messages, local attachments and blog comments stay on the page. [File manager](http://127.0.0.1:54110/nalika/file-manager.html) adds temporary browser links to local files. Moving a row to Trash never removes a file from your device.
- Run `npm run test:classic` with the local preview running. The tests cover the dashboard totals, exports, task moves, responsive layouts, file downloads, inbox, articles and blocked-CDN fallbacks in Chromium and WebKit.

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
| [Toolkit](http://127.0.0.1:54110/nalika/components.html) | Try five standalone recipes or copy markup from 25 workspace examples. Use the starter page as the shell. Interactive samples require the associated JavaScript. |
| [Appearance](http://127.0.0.1:54110/nalika/appearance.html) | Choose Light, Dark or System for all 86 pages. Set table density and desktop sidebar preferences for the workspaces. |

## Reports

[Reports](http://127.0.0.1:54110/nalika/reports.html) shares inclusive UTC dates across four tabs. Choose a 7, 14, 30, 45 or 90 day preset or enter both dates. The previous window ends the day before the selected start and has the same length. Select a metric, then a period. The export uses that exact selection and has only a header when the selection is empty. Follow a row to its record or share the URL to preserve the selection. Sharing a URL does not transfer local edits.

- [Returns](http://127.0.0.1:54110/nalika/reports.html?report=returns) counts cases by request date, units restocked or written off by receipt date and credits by issue date. The CSV includes all dates and amounts for each matching case. Sum the column for the selected metric. Commerce shows credits against orders placed in its selected period and channel, so later issues on older orders can appear in different periods.
- Fulfillment uses order placement dates and present fulfillment status. Cancelled orders are included in placed counts and excluded from Commerce order sales.
- Revenue uses invoice issue dates and current payment status. Paid shows the value of those invoices marked paid, regardless of payment date.
- Retention divides retained paid accounts by the paid cohort active just before the first day. Start-day cancellations count as churn. Trials and accounts starting during the range are excluded from the cohort. The retention detail lists retained accounts. No cohort produces no percentage.
- Support uses the opening date and current state. Urgent tickets can also be resolved. These categories overlap.

## Theme selection

Use the theme menu in the header or on a sign-in or error page. On Appearance, the layout preview shows changes to theme, density and sidebar before you save them. Light and Dark stay fixed. System tracks the device setting, including changes while a page is open. Dark is the initial preference after a reset.

You can also link to [light mode](http://127.0.0.1:54110/nalika/workspace-home.html?theme=light), [dark mode](http://127.0.0.1:54110/nalika/workspace-home.html?theme=dark) or [system mode](http://127.0.0.1:54110/nalika/workspace-home.html?theme=system). Each link sets the saved preference once. Other parameters, such as a customer ID or report filter, stay in the address bar. With browser storage blocked the theme menu still works for the open page.

Keep `js/theme.js` before the first stylesheet in each page. It reads `nalika.workspaces.v13.appearance` before the page paints. The shared palettes live in `shell.css`, with component rules in `theme.css`. Listen for `nalika:theme` on `document` for custom widgets that draw outside the CSS cascade. The event detail is the resolved theme, `light` or `dark`.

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
npm run test:returns
```

The layout sweep covers the 32 workspace routes at 320, 390, 768, 1024, 1280 and 1440 pixels. Regression checks cover 10 classic pages at eight widths, plus login and payment form submission. The journey suite exercises connected records, saved views, exports and cross-tab refresh at 390 and 1440 pixels in each engine. The theme tests check first paint setup, mobile menu fit, cross-tab changes, draft preservation, system changes and reset in both browsers.

Run `npm run test:polish` with the preview and demo CDNs reachable for the form, dropdown, dismissal, tab, product editor and cart journeys.

With the optional CDN libraries available, run `npm run test:charts` to check the ten chart pages in both browsers. It checks the live sales chart palette and quarter selection, Chart.js colors and analytics tile sizing.

## PDF sample

The PDF viewer includes an accessible HTML preview and a one-page download. Run `node tools/build-sample.cjs` after editing the report markup in `nalika/pdf-viewer.html` or its layout in `nalika/report.css`. The script prints just the report using Chromium and the installed Playwright dependency.

## Recovery

The previous release source is tagged `v4.0.0-alpha.16` on `bootstrap-6-alpha-2`. The pre-publication workspace snapshot is tagged `archive/alpha-13-rebuild-2026-12-13`. The earlier Bootstrap 6 maintenance release remains at `v4.0.0-alpha.1.1`. The Bootstrap 5 release is tagged `v3.0.1` on `master`. Restore the workspace release with `git clone --branch v4.0.0-alpha.16 https://github.com/puikinsh/nalika.git`.
