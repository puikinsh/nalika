import { queue, read, write } from './operations.mjs';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { openStore, openDemoStore, transaction, check, Problem } from './database.mjs';
import { identity, createDemoAccount, grants, allow } from './identity.mjs';
import { orders, detail, activity, createOrder, updateOrder } from './orders.mjs';

const resource = /^\/api\/(customers|inventory|tickets|returns)(?:\/([1-9]\d{0,14}))?$/;

// Deliberately separate from the static demo. Never expose a filesystem root.
const assets = new Map([
  ['/', ['text/html', './public/index.html']],
  ['/app.js', ['text/javascript', './public/app.js']],
  ['/operations.js', ['text/javascript', './public/operations.js']],
  ['/views.js', ['text/javascript', './public/views.js']],
  ['/theme.js', ['text/javascript', './public/theme.js']],
  ['/app.css', ['text/css', './public/app.css']],
  ['/logo.png', ['image/png', '../nalika/img/logo/logosn.png']],
  ['/shell.css', ['text/css', '../nalika/shell.css']],
  ['/bootstrap.css', ['text/css', '../vendor/bootstrap/6.0.0-alpha.2/css/bootstrap.min.css']],
  ['/icons.css', ['text/css', '../vendor/bootstrap-icons/1.13.1/bootstrap-icons.css']],
  [
    '/fonts/bootstrap-icons.woff2',
    ['font/woff2', '../vendor/bootstrap-icons/1.13.1/fonts/bootstrap-icons.woff2'],
  ],
]);
async function json(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 8192, 413, 'Request too large.');
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Problem(400, 'Expected JSON.');
  }
  check(body && typeof body === 'object' && !Array.isArray(body));
  return body;
}

export async function start({
  directory,
  port = 54138,
  publicOrigin,
  sample = false,
  production = false,
  demo = false,
}) {
  if (demo && (production || publicOrigin || sample || directory !== undefined))
    throw Error(
      'Run the disposable demo separately on loopback without a data directory or production settings.',
    );
  check(Number.isInteger(port) && port >= 0 && port <= 65535, 400, 'Choose an available port.');
  if (production && !publicOrigin) throw Error('Set NALIKA_ORIGIN to the external HTTPS origin.');
  if (publicOrigin) {
    const target = new URL(publicOrigin);
    if (target.protocol !== 'https:' || target.origin !== publicOrigin || sample)
      throw Error('Provide an HTTPS origin without a path. Sample data is only available on loopback.');
  }
  const files = new Map(
    [...assets].map(([path, [mime, source]]) => [
      path,
      [mime, readFileSync(new URL(source, import.meta.url))],
    ]),
  );
  const db = demo ? openDemoStore() : openStore(directory, sample);
  let preview;
  try {
    if (demo) preview = await createDemoAccount(db);
  } catch (error) {
    db.close();
    throw error;
  }
  let auth, origin;
  const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    function send(data, status = 200) {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    }
    try {
      check(
        req.headers.host === new URL(origin).host && req.url.startsWith('/') && !req.url.startsWith('//'),
        403,
        'Unexpected host.',
      );
      const url = new URL(req.url, origin);
      const path = url.pathname;
      check(url.origin === origin, 403);
      if (files.has(path) && ['GET', 'HEAD'].includes(req.method)) {
        const [type, body] = files.get(path);
        res.writeHead(200, { 'content-type': type, 'content-length': body.length });
        return res.end(body);
      }
      check(path.startsWith('/api/'), 404, 'Not found.');
      check(['POST', 'GET'].includes(req.method), 405, 'Method unavailable.');
      if (req.method === 'POST') {
        check(
          req.headers.origin === origin &&
            req.headers['content-type']?.split(';')[0] === 'application/json',
          403,
          'Use the same origin.',
        );
        const body = await json(req);
        if (path === '/api/invitation') return send(auth.invitation(body.key));
        if (['/api/login', '/api/enroll', '/api/password'].includes(path)) {
          const handler =
            path === '/api/login' ? auth.login : path === '/api/enroll' ? auth.enroll : auth.changePassword;
          res.setHeader('Set-Cookie', await handler(req, body));
          return send({ ok: true });
        }
        // Authorization, write and audit record share the same database transaction.
        const result = transaction(db, () => {
          const actor = auth.current(req);
          if (path === '/api/logout') {
            res.setHeader('Set-Cookie', auth.logout(actor));
            return;
          }
          const endpoint = path.match(resource);
          if (endpoint) return write(db, actor, endpoint[1], Number(endpoint[2] || 0), body);
          if (path === '/api/orders') return createOrder(db, actor, body);
          if (path === '/api/invitations') return auth.invite(actor, body);
          const match = path.match(/^\/api\/(orders|users|invitations|sessions)\/([1-9]\d{0,14})$/);
          if (match) {
            const id = Number(match[2]);
            switch (match[1]) {
              case 'orders':
                return updateOrder(db, actor, id, body);
              case 'users':
                return auth.updateMember(actor, id, body);
              case 'invitations':
                return auth.withdraw(actor, id);
              case 'sessions':
                return auth.revoke(actor, id);
            }
          }
          throw new Problem(404, 'Not found.');
        });
        return send(result ?? { ok: true });
      }
      if (path === '/api/session') {
        const user = auth.current(req, true);
        return send(
          user
            ? {
                user: { id: user.id, name: user.name, email: user.email, role: user.role },
                grants: grants(user),
                csrf: user.csrf,
                ...(preview ? { demoId: preview.id } : {}),
              }
            : { user: null, setup: auth.firstRun(), ...(preview ? { demo: preview.credentials } : {}) },
        );
      }
      const actor = auth.current(req);
      if (path === '/api/sessions') return send(auth.sessions(actor));
      if (path === '/api/team') return send(auth.team(actor));
      if (path === '/api/history') {
        allow(actor, 'admin');
        return send(activity(db));
      }
      allow(actor, 'browse');
      const endpoint = path.match(resource);
      if (endpoint)
        return send(
          endpoint[2]
            ? read(db, endpoint[1], Number(endpoint[2]))
            : queue(db, endpoint[1], url.searchParams),
        );
      if (path === '/api/catalog') {
        allow(actor, 'orders');
        return send({
          customers: db.prepare('SELECT id,name FROM customers ORDER BY name COLLATE NOCASE').all(),
          items: db.prepare('SELECT name,stock FROM items ORDER BY name COLLATE NOCASE').all(),
        });
      }
      if (path === '/api/orders') return send(orders(db, url.searchParams));
      const match = path.match(/^\/api\/orders\/([1-9]\d{0,14})$/);
      if (match) return send(detail(db, Number(match[1])));
      throw new Problem(404, 'Not found.');
    } catch (error) {
      if (error instanceof Problem) return send({ error: error.message }, error.status);
      console.error('Nalika request failed', error.code || error.name);
      send({ error: 'Request failed. Please try again.' }, 500);
    }
  });
  server.on('close', () => db.close());
  try {
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
  } catch (error) {
    db.close();
    throw error;
  }
  origin = publicOrigin || 'http://127.0.0.1:' + server.address().port;
  auth = identity(db, origin, preview?.id);
  return { server, origin, setup: auth.setup };
}

if (import.meta.main) {
  process.umask(0o077);
  const sample = process.argv.includes('--sample');
  const demo = process.argv.includes('--demo');
  const directory =
    process.env.NALIKA_DATA_DIR ||
    (demo ? undefined : join(homedir(), '.local', 'share', sample ? 'nalika-sample' : 'nalika'));
  const { origin, setup } = await start({
    directory,
    demo,
    port: Number(process.env.PORT || (demo ? 54140 : 54138)),
    publicOrigin: process.env.NALIKA_ORIGIN,
    production: process.env.NODE_ENV === 'production',
    sample,
  });
  console.log('Nalika is ready at ' + origin + '/');
  if (setup) {
    const link = origin + '/#join/' + setup;
    // Avoid printing enrollment credentials in service logs.
    if (process.env.NALIKA_ORIGIN) {
      const file = join(directory, 'nalika-setup-' + Date.now() + '.txt');
      writeFileSync(file, link + '\n', { flag: 'wx', mode: 0o600 });
      console.log('Private first-admin link (valid for 30 minutes) saved to ' + file);
    } else console.log('Private first-admin link (valid for 30 minutes)\n' + link);
  }
}
