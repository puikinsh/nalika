# Hosting the operations demo

This example uses a Cloudflare Worker and one SQLite-backed Durable Object per sign-in. It shares the starter’s UI, fixtures, SQL schema and operations modules. Keep it on a separate HTTPS origin from any private installation. No production database, account or payment connections are required.

From the repository root, run `python3 hosted/prepare.py` to copy only the eleven public assets. With Wrangler 4 installed, use `wrangler dev --config hosted/wrangler.jsonc --port 54149 --ip 127.0.0.1 --local-protocol https`. Run `node hosted/check.cjs` after installing the repository’s Playwright browsers. The test allows a self-signed certificate only on this local test origin.

Before deployment, choose a unique Worker name, rate limiter namespace IDs and an unused demo hostname on your account. Run `wrangler deploy --config hosted/wrangler.jsonc --domain YOUR_HOSTNAME`. The assets and API must share the same origin. The production smoke test for this release is `node hosted/check.cjs https://nalika-demo.colorlib.com/`.

## Isolation and limits

- The prefilled sign-in is a public demonstration. A short-lived sign-in cookie matches the displayed password. A successful sign-in replaces it with a separate random, secure, HTTP-only session cookie and selects a fresh object.
- Each visit gets a separate SQLite store. A scheduled alarm clears it after 30 minutes. Signing out clears it immediately. Each write checks the request origin and session token, then runs the business operation in a synchronous transaction.
- Visitors may try editing sample teammates. They cannot set passwords or send invitations. The private starter supplies those account functions. Never enter real personal data or credentials in the demo.
- The example limits sign-ins and API traffic by client IP, caps request bodies at 8 KiB and allows 200 changes per visit. Host usage can incur Cloudflare charges. Configure usage monitoring before promoting your own deployment.
