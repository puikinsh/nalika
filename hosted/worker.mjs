// Public, temporary workspace. Never bind a private starter database or accept real credentials.
import { DurableObject } from 'cloudflare:workers';
import { initializeTables } from '../starter/schema.mjs';
import { check, Problem, record } from '../starter/rules.mjs';
import { orders, detail, createOrder, updateOrder, activity } from '../starter/orders.mjs';
import { queue, read, write } from '../starter/operations.mjs';

const user = { id: 1, name: 'Avery Chen', email: 'demo@nalika.test', role: 'Admin' };
const seconds = 1800;
const expired = 'This demo has ended. Sign in for a fresh workspace.';
const sessionName = '__Host-nalika-example';
const loginName = '__Host-nalika-entry';
const token = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().slice(0, 8);
const cookie = (key, value, lifetime) =>
  key + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + lifetime;
function value(req, key) {
  const pair = (req.headers.get('Cookie') || '').split(/;\s*/).find((s) => s.startsWith(key + '='));
  return pair?.slice(key.length + 1);
}
function credential() {
  let password;
  do {
    password = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .slice(0, 22);
  } while (
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[-_]/.test(password)
  );
  return password;
}
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
function json(data, status = 200, cookies = []) {
  const response = Response.json(data, { status, headers });
  for (const entry of cookies) response.headers.append('Set-Cookie', entry);
  return response;
}
function signIn(req) {
  const previous = value(req, loginName);
  const password = /^[a-zA-Z0-9_-]{22}$/.test(previous || '') ? previous : credential();
  return json({ user: null, setup: false, demo: { email: user.email, password, hosted: true } }, 200, [
    cookie(loginName, password, seconds),
    cookie(sessionName, '', 0),
  ]);
}

// Match the sync statement methods used by the shared order and operations modules.
function adapter(sql) {
  return {
    exec: (query) => sql.exec(query),
    prepare(query) {
      const command = query.replaceAll('fold(', 'lower(');
      const all = (...params) => sql.exec(command, ...params).toArray();
      return {
        all,
        get: (...params) => all(...params)[0],
        run(...params) {
          sql.exec(command, ...params).toArray();
          return {
            get lastInsertRowid() {
              return sql.exec('SELECT last_insert_rowid() AS id').one().id;
            },
          };
        },
      };
    },
  };
}

function dispatch(db, method, path, query, body, started) {
  const params = new URLSearchParams(query);
  const collection = path.match(/^\/api\/(customers|inventory|tickets|returns)(?:\/([1-9]\d{0,14}))?$/);
  const order = path.match(/^\/api\/orders\/([1-9]\d{0,14})$/);
  if (method === 'GET') {
    if (collection)
      return collection[2]
        ? read(db, collection[1], Number(collection[2]))
        : queue(db, collection[1], params);
    if (order) return detail(db, Number(order[1]));
    if (path === '/api/orders') return orders(db, params);
    if (path === '/api/catalog')
      return {
        customers: db.prepare('SELECT id,name FROM customers ORDER BY name COLLATE NOCASE').all(),
        items: db.prepare('SELECT name,stock FROM items ORDER BY name COLLATE NOCASE').all(),
      };
    if (path === '/api/history') return activity(db);
    if (path === '/api/sessions')
      return [{ id: 1, device: 'Demo browser', created: started, seen: Date.now(), current: true }];
    if (path === '/api/team')
      return {
        users: db.prepare('SELECT id,name,email,role,enabled FROM users ORDER BY name').all(),
        invitations: [],
      };
  } else {
    if (collection) return write(db, user, collection[1], Number(collection[2] || 0), body);
    if (order) return updateOrder(db, user, Number(order[1]), body);
    if (path === '/api/orders') return createOrder(db, user, body);
    const teammate = path.match(/^\/api\/users\/([23])$/);
    if (teammate) {
      check(['Viewer', 'Member', 'Admin'].includes(body.role) && typeof body.enabled === 'boolean');
      db.prepare('UPDATE users SET role=?,enabled=? WHERE id=?').run(
        body.role,
        Number(body.enabled),
        Number(teammate[1]),
      );
      record(
        db,
        1,
        body.enabled ? 'Set role to ' + body.role : 'Suspended account',
        'Sample teammate ' + teammate[1],
      );
      return { ok: true };
    }
    throw new Problem(403, 'Private account changes are unavailable in this demo.');
  }
  throw new Problem(404, 'Unknown record.');
}

export class Visit extends DurableObject {
  async begin() {
    const started = Date.now();
    const storage = this.ctx.storage;
    await storage.setAlarm(started + seconds * 1000);
    storage.transactionSync(() => {
      const db = adapter(storage.sql);
      initializeTables(db, true);
      db.exec('CREATE TABLE visit (started INTEGER,csrf TEXT,writes INTEGER)');
      db.prepare('INSERT INTO visit VALUES (?,?,0)').run(started, token());
      for (const row of [
        [user.name, user.email, user.role],
        ['Samira Bond', 'samira@nalika.test', 'Member'],
        ['Morgan Blake', 'morgan@nalika.test', 'Viewer'],
      ]) {
        db.prepare("INSERT INTO users(name,email,role,password) VALUES(?,?,?,'disabled')").run(...row);
      }
      record(db, 1, 'Signed in', 'Demo browser');
    });
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
  async request(method, path, query, csrf, body) {
    const storage = this.ctx.storage;
    const db = adapter(storage.sql);
    if (!db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='visit'").get())
      return { status: 401 };
    const state = db.prepare('SELECT * FROM visit').get();
    if (state.started + seconds * 1000 <= Date.now()) {
      await storage.deleteAll();
      return { status: 401 };
    }
    try {
      if (method === 'POST') {
        check(csrf === state.csrf, 403, 'Refresh the demo before trying again.');
        if (path === '/api/logout') {
          await storage.deleteAll();
          return { data: { ok: true } };
        }
        check(state.writes < 200, 429, 'Sign out to start another sample workspace.');
      } else if (path === '/api/session') {
        return {
          data: { user, grants: { orders: true, admin: true }, csrf: state.csrf, hosted: true, demoId: 1 },
        };
      }
      const result = storage.transactionSync(() => {
        if (method === 'POST') db.exec('UPDATE visit SET writes=writes+1');
        return dispatch(db, method, path, query, body, state.started);
      });
      return { data: result };
    } catch (error) {
      if (error instanceof Problem) return { status: error.status, data: { error: error.message } };
      throw error;
    }
  }
}

async function serve(request, env) {
  const url = new URL(request.url);
  const { pathname: path, search } = url;
  const { method } = request;
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    if (method !== 'GET') return json({ error: 'HTTPS required.' }, 403);
    url.protocol = 'https:';
    return Response.redirect(url.href, 308);
  }
  if (!path.startsWith('/api/')) {
    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    for (const [key, val] of Object.entries(headers)) response.headers.set(key, val);
    return response;
  }
  check(method === 'GET' || method === 'POST', 405);
  const key = request.headers.get('CF-Connecting-IP') || 'local';
  check((await env.API.limit({ key })).success, 429, 'Please slow down and try again shortly.');
  let body = null;
  if (method === 'POST') {
    check(
      request.headers.get('origin') === url.origin &&
        request.headers.get('content-type')?.split(';')[0] === 'application/json',
      403,
      'Use the same origin.',
    );
    const decoder = new TextDecoder();
    let size = 0;
    let input = '';
    check(request.body);
    for await (const part of request.body) {
      size += part.byteLength;
      check(size <= 8192, 413, 'Check the request size.');
      input += decoder.decode(part, { stream: true });
    }
    try {
      body = JSON.parse(input + decoder.decode());
    } catch {
      throw new Problem(400, 'Expected JSON.');
    }
    check(body && typeof body === 'object' && !Array.isArray(body));
    if (path === '/api/login') {
      check(
        (await env.SIGN_INS.limit({ key })).success,
        429,
        'Please wait a minute before signing in again.',
      );
      const password = value(request, loginName);
      check(
        password && password === body.password && body.email === user.email,
        401,
        'Refresh the page for a new demo password.',
      );
      const id = token();
      await env.VISITS.getByName(id).begin();
      return json({ ok: true }, 200, [cookie(sessionName, id, seconds), cookie(loginName, '', 0)]);
    }
  }
  const id = value(request, sessionName);
  const session = path === '/api/session' && method === 'GET';
  if (!/^[a-f0-9]{40}$/.test(id || '')) {
    if (session) return signIn(request);
    return json({ error: expired }, 401);
  }
  const result = await env.VISITS.getByName(id).request(
    method,
    path,
    search,
    request.headers.get('x-csrf-token'),
    body,
  );
  if (result.status === 401) return session ? signIn(request) : json({ error: expired }, 401);
  return json(
    result.data,
    result.status || 200,
    path === '/api/logout' && method === 'POST' && !result.status ? [cookie(sessionName, '', 0)] : [],
  );
}
export default {
  async fetch(request, env) {
    try {
      return await serve(request, env);
    } catch (error) {
      if (error instanceof Problem) return json({ error: error.message }, error.status);
      console.error('Demo request failed', error.name);
      return json({ error: 'The demo could not open this workspace. Refresh and try again.' }, 503);
    }
  },
};
