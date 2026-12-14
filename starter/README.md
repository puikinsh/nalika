# Nalika Operations Starter · 4.0.0-alpha.25

Run orders, customer accounts, inventory, support and returns in one workspace on Node.js and SQLite. The starter uses Nalika’s Bootstrap 6 Alpha 2 stylesheet, icon font, theme tokens, role presets and sample order model. The dashboard, accounts and API are all served from one origin. There are no runtime npm packages or third-party requests.

[![The starter with sample orders in dark mode](screenshots/orders.png)](screenshots/orders.png)

[Support queue](screenshots/support.png) · [Mobile order dialog](screenshots/order-phone.png) · [Mobile return receipt](screenshots/return-phone.png)

### Hosted demo

[Open the HTTPS demo](https://nalika-demo.colorlib.com/) and sign in with the prefilled details. Each sign-in creates an isolated sample workspace for up to 30 minutes. Signing out clears it. You can edit the sample teammates. To create real accounts, invite people or change passwords, use a private installation. Never enter private data in a demo.

### Quick demo

From the repository or extracted ZIP root, use Node.js 24.12+ with built-in SQLite and run `node starter/server.mjs --demo`. Open [the local demo](http://127.0.0.1:54140/) and select **Sign in**.

Both fields are prefilled. Copy either value from **Demo credentials** or select the text manually. **Restore** appears if the values change. The demo creates a random 22-character password on every start. Restarting also discards all changes, accounts and sessions.

This demo is a shared sandbox with administrator access for anyone who can reach it. Use fictional data only. It runs in memory on loopback and rejects `--sample`, a data directory, a public origin or production mode. It never uses credentials from a saved workspace.

### Start a private workspace

Choose one command below for a persistent database. These modes keep sign-in fields private.

| Start with | Command | Default directory |
| --- | --- | --- |
| Linked sample records | `node starter/server.mjs --sample` | `~/.local/share/nalika-sample` |
| Empty workspace | `node starter/server.mjs` | `~/.local/share/nalika` |

1. On a new database the terminal prints a private setup link. Open it within 30 minutes and create the first administrator. If it expires, restart the process for a new link. A second account cannot claim that link.
2. On subsequent visits sign in at [127.0.0.1:54138](http://127.0.0.1:54138/). Keep the whole directory together. Only the server’s allowlisted assets are public.
3. Choose **New order**, select an existing customer and product or enter new names. Enter the quantity and the total in USD for the entire order. Open the order, move it from Processing to Ready, then to Fulfilled. Processing and Ready can also transition to Cancelled. Both final states are closed.
4. Open **Team** and create an invitation. Copy the link into a separate private window to try another role. Deliver it privately to the intended recipient. Anyone with the link can claim that role until it is used, revoked or expires in 24 hours. Email delivery and ownership verification are outside this example.
5. Check **Activity** for the last 100 workspace events. Open **Account** to change your password or sign out another device. Restart the server to confirm the same accounts and orders persist.

Sample rows are inserted only when creating the sample database. `NALIKA_DATA_DIR` overrides **both** default paths, so use separate directories for sample and business data. Keep the directory private, outside this project, and on a local disk. The server requires mode 0700 on Unix. Dates use UTC calendar days. The browser only stores the color preference in local storage.

### Try a return with the sample records

A new demo or fresh sample starts with 234 orders, 16 customers, 10 inventory items, 53 tickets and 9 returns. The sample counts are opening balances. Existing events are already reflected in those balances.

1. Open **Support** and search for **TKT-706**. Slate Logistics wants to return one of two desk lights on **ORD-4183**. Assign the ticket to yourself, add a note and save.
2. Choose **Request return**, select one unit and enter a reason. The order remains fulfilled. The ticket moves to **In progress**.
3. Choose **Restock** and confirm receipt. Stock for **SKU-108** rises from 38 to 39. The ticket moves to **Waiting** and the return to **Credit due**. **Write-off** instead leaves the count unchanged.
4. As an administrator, choose **Issue $78.00 credit**. Follow the customer link to see the new ledger entry. Search **Support** again for **TKT-706** to see it resolved. Credits are internal entries only. No money changes hands.

[![Support tickets with priority, assignment and status](screenshots/support.png)](screenshots/support.png)

### Working with real counts and existing orders

- **Customers** shows contact details, orders, tickets, returns and issued credits. Each distinct customer or item name identifies one record. Case and spelling matter. New order names create records automatically. Use the suggestions to avoid duplicates.
- **Inventory** tracks physical counts, a low-stock threshold, the latest 50 movements and the latest 20 orders for an item. Products created in Orders are uncounted. Enter an opening count to start tracking. Fulfillment deducts units once from counted items and fails if stock is insufficient. Uncounted products can still be fulfilled. Before restocking an uncounted product, count its stock excluding the incoming return.
- **Support** tracks assignments, priority, status and internal notes. All workspace users can read those notes. Start a case from the customer or order to link it automatically. Tickets can be assigned only to active members and administrators.
- **Returns** accepts one open request per fulfilled order. Start from an eligible ticket, or let the starter create a matching ticket. A flag blocks receipt and credit until cleared. Decline is available only before receipt. A decline frees the units for a future request. Partial credits use the cumulative share of the order total in whole cents, with any remainder on the last units. A ticket with an open return cannot be resolved manually.

### Upgrading from alpha.24

Stop the old server and back up the entire private data directory before starting alpha.25. Try the upgrade on a separate copy first. Startup upgrades schema version 1 to 2 in a transaction. It links matching names, preserves order history and leaves stock uncounted. It never replays old fulfillments or injects sample cases into an existing workspace. For the walkthrough above, run `--demo` without a data directory or choose a fresh `NALIKA_DATA_DIR` with `--sample`. To revert, stop the new server and restore the old directory from backup before running alpha.24.

### Permissions

| Action | Viewer | Member | Admin |
| --- | --- | --- | --- |
| Read all five queues, notes, histories and credit balances | Yes | Yes | Yes |
| Manage own password and sessions | Yes | Yes | Yes |
| Manage orders, contacts, inventory, tickets and return receipts | — | Yes | Yes |
| Issue account credits | — | — | Yes |
| Manage other users, revoke invitations, see workspace activity | — | — | Yes |

Roles are resolved from SQLite for each request. The starter uses a subset of the gallery’s presets. No role selector or client-supplied actor is trusted. Editing access signs the affected account out on every device and cancels invitations issued by that account. An administrator cannot edit their own role. Keep a second authorized administrator available. There is no self-service password recovery or MFA in this starter.

### Connect another client

The browser client in `starter/public/app.js` demonstrates the request lifecycle. All POSTs require the configured Origin and JSON. Authenticated POSTs also send the `csrf` value from `GET /api/session` as `X-CSRF-Token`. Use cookie credentials on the same origin. Errors use `{ "error": "..." }`.

| Method and route | Use |
| --- | --- |
| GET `/api/session` | Current identity, capabilities and CSRF token, or first-run state |
| POST `/api/invitation`, `/api/enroll` | Inspect a private key, then create the first user or accept the invitation |
| POST `/api/login`, `/api/logout`, `/api/password` | Authenticate, sign out, or rotate a password with the current password |
| GET `/api/sessions`, POST `/api/sessions/:id` | List this user’s sessions or end another session |
| GET `/api/team`, POST `/api/users/:id` | Admin directory or change a teammate’s role and enabled state |
| POST `/api/invitations`, `/api/invitations/:id` | Create or revoke an invitation |
| GET `/api/orders?q=&status=Ready&sort=value&page=1` | Ten rows per page plus counts across matching statuses. Omit sort for newest first |
| POST `/api/orders` | Create with customer, product, quantity and integer cents |
| GET `/api/catalog` | Customer names and product names with counts for the order form (member or admin) |
| GET `/api/orders/:id` | Order, allowed next states, history, item, related tickets, returns and eligible units |
| POST `/api/orders/:id` | Submit the next status and the version that was read. Reload after a 409 conflict |
| GET `/api/customers`, `/api/inventory`, `/api/tickets`, `/api/returns` | Search with `q`, `page` and `status`. Use the returned count labels as filters. Append `/:id` for a record with its related data |
| POST `/api/customers` or `/api/customers/:id` | Create a named customer or edit contact name and email |
| POST `/api/inventory` or `/api/inventory/:id` | Create an item or set a physical count and minimum. Give a reason for changes |
| POST `/api/tickets` or `/api/tickets/:id` | Open a case with `customerId` or `orderId`, or set owner, status, priority and optional note |
| POST `/api/returns` | Supply `orderId`, `quantity`, `reason` and optional matching `ticketId` |
| POST `/api/returns/:id` | Set `op` to `flag`, `clear`, `decline`, `receive` or `credit`. Include a reason for flag or decline and a disposition for receipt |
| GET `/api/history` | Recent workspace audit events |

Use numeric IDs without prefixes in the API. Include the last read `version` on updates to these records. On a 409 conflict, reopen the record before retrying. Each operation commits its related changes and history together. This starter has no payment processor, external warehouse or shipping integration. It is independent of the static gallery and its browser storage.

### Before deployment

Run one application process as an unprivileged user on a dedicated host name. Keep the service on loopback behind an HTTPS reverse proxy. Preserve the external Host and Origin, disable caching, limit request rates at the edge, and forward the entire site to the application. Do not serve the checkout or database as a directory. Example environment for a service manager follows.

```sh
NODE_ENV=production
NALIKA_ORIGIN=https://orders.example.com
NALIKA_DATA_DIR=/var/lib/nalika
PORT=54138
```

Start `node starter/server.mjs` from the project root. Production mode requires a bare HTTPS origin without a trailing slash. The initial setup URL is written to a private `nalika-setup-*.txt` in the data directory. Read it on the server and remove it after enrollment. Credentials, keys and database files do not belong in source control.

Sessions expire after 30 minutes of inactivity or 12 hours total. The browser uses a host-only HttpOnly SameSite=Strict cookie, with Secure and the __Host- prefix on HTTPS. Only session and invitation digests are recorded. Passwords use salted scrypt. Authentication throttles are process-local. A revoked browser loses API access immediately and checks session validity on focus and every minute. See the [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) guidance.

Use SQLite’s online backup facility, or stop the service before copying the private data directory with its WAL files. Protect backups like the database. Test restores separately and invalidate outstanding invitations and sessions when rolling back. This is a starting point for a single team. Review access policy, password recovery, monitoring, data retention and backups before introducing real customer data.

### Verify or rebuild

- `node --test starter/tests/api.test.mjs` runs the API suite with disposable databases.
- In the Nalika source checkout, run `npm ci` and install Playwright’s Chromium and WebKit browsers, then run `npm --prefix starter run test:browser` to check both demo and private sign-in flows. Browser tooling is optional and excluded from the runtime.
- `python3 starter/package.py` produces a deterministic ZIP and SHA-256 file under `dist/`. The allowlist keeps developer data and runtime files out.
