# Nalika Operations Starter

A runnable, single-workspace order desk for Node.js and SQLite. The starter uses Nalika’s Bootstrap 6 Alpha 2 stylesheet, icon font, theme tokens, role presets and sample order model. The dashboard, accounts and API are all served from one origin. There are no runtime npm packages or third-party requests.

[![The starter with sample orders in dark mode](screenshots/orders.png)](screenshots/orders.png)

[View the mobile order dialog](screenshots/order-phone.png)

### Start locally

Use Node.js 24.12+ with built-in SQLite. From the repository or the extracted ZIP root, run one command.

| Start with | Command | Default directory |
| --- | --- | --- |
| 234 example orders | `node starter/server.mjs --sample` | `~/.local/share/nalika-sample` |
| Empty order book | `node starter/server.mjs` | `~/.local/share/nalika` |

1. On a new database the terminal prints a private setup link. Open it within 30 minutes and create the first administrator. If it expires, restart the process for a new link. A second account cannot claim that link.
2. On subsequent visits sign in at [127.0.0.1:54138](http://127.0.0.1:54138/). Keep the whole directory together. Only the server’s allowlisted assets are public.
3. Choose **New order**, enter a customer, product, quantity and the total in USD for the entire order. Open the order, move it from Processing to Ready, then to Fulfilled. Processing and Ready can also transition to Cancelled. Both final states are closed.
4. Open **Team** and create an invitation. Copy the link into a separate private window to try another role. Deliver it privately to the intended recipient. Anyone with the link can claim that role until it is used, revoked or expires in 24 hours. Email delivery and ownership verification are outside this example.
5. Check **Activity** for the last 100 account and order events. Open **Account** to change your password or sign out another device. Restart the server to confirm the same accounts and orders persist.

Sample rows are inserted only when creating the sample database. `NALIKA_DATA_DIR` overrides **both** default paths, so use separate directories for sample and business data. Keep the directory private, outside this project, and on a local disk. The server requires mode 0700 on Unix. Dates use UTC calendar days. The browser only stores the color preference in local storage.

### Permissions

| Action | Viewer | Member | Admin |
| --- | --- | --- | --- |
| View orders, totals and order histories | Yes | Yes | Yes |
| Manage own password and sessions | Yes | Yes | Yes |
| Create orders and update fulfillment | — | Yes | Yes |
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
| GET `/api/orders/:id` | Current order, allowed next states and order history |
| POST `/api/orders/:id` | Submit the next status and the version that was read. Reload after a 409 conflict |
| GET `/api/history` | Recent workspace audit events |

Writes and history are committed together. A fulfilled order updates the local record only. This starter has no payment, stock or shipping integration. It is independent of the static gallery and its browser storage.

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
- In the Nalika source checkout, run `npm ci` and install Playwright’s Chromium and WebKit browsers, then `node starter/tests/browser.mjs`. Browser tooling is optional and excluded from the runtime.
- `python3 starter/package.py` produces a deterministic ZIP and SHA-256 file under `dist/`. The allowlist keeps developer data and runtime files out.
