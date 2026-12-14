import test from 'node:test';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { request as httpRequest } from 'node:http';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { start } from '../server.mjs';
import { openStore } from '../database.mjs';

const pass = () => randomBytes(20).toString('hex');
const owner = { name: 'Avery Chen', email: 'avery@example.test', password: pass() };
async function setup(t, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'nalika-api-'));
  let live;
  async function stop() {
    if (!live?.server.listening) return;
    const closed = once(live.server, 'close');
    live.server.close();
    await closed;
  }
  async function boot() {
    live = await start({ port: 0, directory: options.demo ? undefined : directory, ...options });
    return live.setup;
  }
  t.after(async () => {
    await stop();
    rmSync(directory, { recursive: true, force: true });
  });
  function client() {
    let cookie = '',
      csrf = '';
    async function request(path, body, expected = 200, extra = {}) {
      const headers = {
        cookie,
        origin: live.origin,
        'content-type': 'application/json',
        'x-csrf-token': csrf,
        ...extra,
      };
      const response = await fetch(live.origin + '/api/' + path, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(response.status, expected, path + ' expected ' + expected + ' got ' + response.status);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const set = response.headers.get('set-cookie');
      if (set) {
        assert.match(set, /SameSite=Strict/);
        assert.match(set, /HttpOnly/);
        cookie = set.split(';')[0];
      }
      const result = await response.json();
      if (path === 'session') csrf = result.csrf;
      return result;
    }
    return { request, session: () => request('session'), cookie: () => cookie };
  }
  const key = await boot();
  const admin = client();
  if (options.demo) {
    const { demo, setup } = await admin.session();
    assert.equal(setup, false);
    await admin.request('login', demo);
  } else {
    assert.equal((await admin.session()).demo, undefined);
    await admin.request('enroll', { ...owner, key });
  }
  assert.equal((await admin.session()).user.role, 'Admin');
  async function add(role, email) {
    const invite = await admin.request('invitations', { role, email });
    const key = invite.link.split('/').pop();
    const user = client();
    const credentials = {
      key,
      name: 'Tester',
      email: 'ignored@example.test',
      password: pass(),
      role: 'Admin',
    };
    await user.request('enroll', credentials);
    const { user: who } = await user.session();
    assert.equal(who.email, email);
    assert.equal(who.role, role);
    await user.request('invitation', { key }, 410);
    return { ...user, ...who, password: credentials.password };
  }
  return { directory, admin, client, add, key, origin: live.origin, stop, boot };
}
test('setup is one-use and API and private files are isolated', async (t) => {
  const { client, key, origin, admin, directory } = await setup(t);
  const anon = client();
  assert.equal((await anon.session()).user, null);
  await anon.request('invitation', { key }, 410);
  for (const path of ['orders', 'orders/4201', 'sessions', 'team', 'history'])
    await anon.request(path, null, 401);
  for (const path of [
    'starter/server.mjs',
    'nalika.sqlite',
    'package.json',
    'nalika/index.html',
    '__nalika/orders',
  ]) {
    assert.equal((await fetch(origin + '/' + path)).status, 404);
  }
  await admin.request('orders', {}, 403, { origin: 'https://example.test' });
  await admin.request('orders', {}, 403, { 'x-csrf-token': '' });
  await admin.request('orders', {}, 403, { 'content-type': 'text/plain' });
  await admin.request('users/1', { role: 'Viewer', enabled: false }, 409);
  const db = new DatabaseSync(join(directory, 'nalika.sqlite'), { readOnly: true });
  assert.match(db.prepare('SELECT password FROM users').get().password, /^scrypt-v1:/);
  assert.notEqual(db.prepare('SELECT digest FROM sessions').get().digest, admin.cookie().split('=')[1]);
  db.close();
});
test('member fulfillment survives a restart and rejects a conflicting status change', async (t) => {
  const { admin, add, stop, boot, client } = await setup(t);
  const member = await add('Member', 'm@example.test');
  const before = await member.request('orders');
  assert.equal(before.total, 0);
  const input = { customer: 'Rīga Studio North', product: 'Monitor', quantity: 2, cents: 21999 };
  await member.request('orders', { ...input, cents: 10.1 }, 400);
  const { id } = await member.request('orders', { ...input, status: 'Fulfilled', role: 'Admin' });
  const catalog = await member.request('catalog');
  assert.equal(catalog.customers[0].name, input.customer);
  assert.deepEqual(catalog.items, [{ name: input.product, stock: null }]);
  const row = 'orders/' + id;
  await member.request(row, { status: 'Fulfilled', version: 1 }, 409);
  await member.request(row, { status: 'Ready', version: 1 });
  await admin.request(row, { status: 'Cancelled', version: 1 }, 409);
  await member.request(row, { status: 'Fulfilled', version: 2 });
  await member.request(row, { status: 'Processing', version: 3 }, 409);
  await stop();
  assert.equal(await boot(), null);
  const fresh = client();
  await fresh.request('login', owner);
  const record = await fresh.request(row);
  assert.equal(record.order.status, 'Fulfilled');
  assert.equal(record.order.cents, input.cents);
  assert.equal(record.history.length, 3);
  assert.equal(record.history[0].name, member.name);
  assert.equal((await fresh.request('orders?q=North&status=Fulfilled')).total, 1);
  assert.equal((await fresh.request('orders?q=' + encodeURIComponent('RĪGA'))).total, 1);
});
test('viewer cannot write or administer. Role changes and suspension invalidate sessions', async (t) => {
  const { admin, client, add } = await setup(t, { sample: true });
  const viewer = await add('Viewer', 'v@example.test');
  assert.equal((await viewer.request('orders')).total, 234);
  await viewer.request('orders/4201', { status: 'Fulfilled', role: 'Admin', version: 1 }, 403);
  await viewer.request('orders', { role: 'Admin' }, 403);
  await viewer.request('team', null, 403);
  await viewer.request('invitations', { email: 'test@example.test', role: 'Admin' }, 403);
  await viewer.request('history', null, 403);
  await admin.request('users/' + viewer.id, { role: 'Member', enabled: true });
  await viewer.request('orders', null, 401);
  const login = client();
  await login.request('login', viewer);
  assert.equal((await login.session()).user.role, 'Member');
  await admin.request('users/' + viewer.id, { role: 'Member', enabled: false });
  await login.request('orders', null, 401);
  await login.request('login', viewer, 401);
});
test('invitation revocation, expiry and issuer changes', async (t) => {
  const { admin, directory, add } = await setup(t);
  const invite = async (issuer = admin) =>
    (await issuer.request('invitations', { email: 'person@example.test', role: 'Member' })).link
      .split('/')
      .pop();
  const key = await invite();
  await admin.request('enroll', { key, password: 'short', name: 'Test' }, 400);
  const id = (await admin.request('team')).invitations[0].id;
  await admin.request('invitations/' + id, {});
  await admin.request('invitation', { key }, 410);
  const key2 = await invite();
  const db = new DatabaseSync(join(directory, 'nalika.sqlite'));
  db.exec('UPDATE invitations SET expires=0');
  db.close();
  await admin.request('invitation', { key: key2 }, 410);
  const colleague = await add('Admin', 'second@example.test');
  const key3 = await invite(colleague);
  await admin.request('users/' + colleague.id, { role: 'Member', enabled: true });
  await admin.request('invitation', { key: key3 }, 410);
});
test('parallel redemption of a single invitation creates exactly one account', async (t) => {
  const { admin, origin } = await setup(t);
  const key = (await admin.request('invitations', { email: 'only@example.test', role: 'Member' })).link
    .split('/')
    .pop();
  const enroll = async () =>
    fetch(origin + '/api/enroll', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Tester', password: pass(), key }),
    });
  const responses = await Promise.all([enroll(), enroll()]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 410]);
  assert.equal((await admin.request('team')).users.length, 2);
});
test('session revocation, password rotation and sign-out', async (t) => {
  const { admin, client, add } = await setup(t);
  const viewer = await add('Viewer', 'reader@example.test');
  const second = client();
  await second.request('login', owner);
  const remote = (await admin.request('sessions')).find((s) => !s.current);
  await viewer.request('sessions/' + remote.id, {}, 404);
  await admin.request('sessions/' + remote.id, {});
  await second.request('orders', null, 401);
  await second.request('login', owner);
  const original = admin.cookie();
  const changed = pass();
  await admin.request('password', { current: owner.password, password: changed });
  assert.notEqual(admin.cookie(), original);
  await admin.session();
  await second.request('orders', null, 401);
  await second.request('login', owner, 401);
  await admin.request('logout', {});
  await admin.request('orders', null, 401);
  await admin.request('login', { ...owner, password: changed });
});
test('idle timeout, absolute expiry and bounded failed login attempts', async (t) => {
  const { admin, client, directory } = await setup(t);
  const db = new DatabaseSync(join(directory, 'nalika.sqlite'));
  db.exec('UPDATE sessions SET seen=0');
  await admin.request('orders', null, 401);
  const user = client();
  await user.request('login', owner);
  db.exec('UPDATE sessions SET expires=0');
  db.close();
  await user.request('orders', null, 401);
  for (let i = 0; i < 8; i++)
    await user.request('login', { email: 'other@example.test', password: pass() }, 401);
  await user.request('login', { email: 'other@example.test', password: pass() }, 429);
});
test('the disposable credential is generated only for an isolated demo and cannot be changed by guests', async (t) => {
  const { client, admin, add, stop, boot } = await setup(t, { demo: true });
  const guest = client();
  const { demo } = await guest.session();
  assert.equal(demo.email, 'demo@nalika.test');
  assert(
    demo.password.length === 22 && [/[a-z]/, /[A-Z]/, /\d/, /[-_]/].every((re) => re.test(demo.password)),
  );
  assert.equal((await admin.session()).demo, undefined);
  await guest.request('orders', null, 401);
  await guest.request('login', { ...demo, password: pass() }, 401);
  await guest.request('login', demo);
  const { user, demoId } = await guest.session();
  assert.equal(user.id, demoId);
  assert.equal((await guest.request('orders')).total, 234);
  await guest.request('password', { current: demo.password, password: pass() }, 403);
  const second = await add('Admin', 'other@example.test');
  await second.request('users/' + user.id, { role: 'Viewer', enabled: false }, 403);
  await guest.request('logout', {});
  assert((await guest.session()).demo.password === demo.password);
  await stop();
  await boot();
  const next = client();
  assert((await next.session()).demo.password !== demo.password);
  await next.request('login', demo, 401);
});

test('the demo command serves prefilled access without a setup file', { timeout: 15000 }, async (t) => {
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL('../server.mjs', import.meta.url)), '--demo'],
    {
      env: { PORT: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  const done = once(child, 'close');
  t.after(async () => {
    if (child.exitCode === null && !child.signalCode) child.kill();
    await done;
  });
  const ready = await Promise.race([
    once(child.stdout, 'data').then(([chunk]) => String(chunk).trim()),
    done.then(() => {
      throw Error('Demo exited before startup');
    }),
  ]);
  assert.match(ready, /^Nalika is ready at http:\/\/127\.0\.0\.1:\d+\/$/);
  const session = await fetch(new URL('api/session', ready.split(' ').at(-1)));
  const state = await session.json();
  assert.equal(state.setup, false);
  assert.equal(state.demo.email, 'demo@nalika.test');
  assert.equal(state.demo.password.length, 22);
});

test('demo startup rejects persistent data and production configuration', async () => {
  for (const options of [
    { directory: 'not-a-demo' },
    { production: true },
    { publicOrigin: 'https://example.test' },
    { sample: true },
  ]) {
    await assert.rejects(start({ port: 0, demo: true, ...options }), /disposable demo/);
  }
});

test('production requires an explicit HTTPS site and refuses sample seeding', async () => {
  await assert.rejects(start({ production: true }), /HTTPS/);
  await assert.rejects(start({ production: true, publicOrigin: 'http://example.test' }), /HTTPS/);
  await assert.rejects(start({ publicOrigin: 'https://example.test', sample: true }), /Sample/);
});

test('HTTPS proxy configuration enforces the public host and sets a secure session cookie', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'nalika-proxy-'));
  const { server, origin, setup } = await start({
    port: 0,
    directory,
    publicOrigin: 'https://orders.example.test',
    production: true,
  });
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    await closed;
    rmSync(directory, { recursive: true, force: true });
  });
  const register = (host) =>
    new Promise((resolve, reject) => {
      const req = httpRequest(
        {
          host: '127.0.0.1',
          port: server.address().port,
          path: '/api/enroll',
          method: 'POST',
          headers: { host, origin, 'content-type': 'application/json' },
        },
        (res) => {
          res.resume();
          resolve(res);
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify({ ...owner, key: setup }));
    });
  assert.equal((await register('localhost')).statusCode, 403);
  const response = await register('orders.example.test');
  assert.equal(response.statusCode, 200);
  const cookie = response.headers['set-cookie'][0];
  assert.match(cookie, /^__Host-nalika=/);
  assert.match(cookie, /; Secure/);
  assert.match(cookie, /; Path=\//);
  assert.doesNotMatch(cookie, /Domain=/i);
});

test('customer, ticket, order, quantity, restock and admin credit share one transaction per transition', async (t) => {
  const { admin, add, stop, boot, client } = await setup(t, { sample: true });
  const member = await add('Member', 'support@example.test');
  const submit = { orderId: 4183, ticketId: 706, quantity: 1, reason: 'Ordered by mistake' };
  const before = await admin.request('inventory/108');
  const startBalance = (await admin.request('customers/207')).customer.balance;
  await member.request('returns', { ...submit, orderId: 4201 }, 409);
  await member.request('returns', { ...submit, ticketId: 701 }, 409);
  await member.request('returns', { ...submit, quantity: 3 }, 409);
  const { id } = await member.request('returns', submit);
  await member.request('returns', submit, 409);
  const path = 'returns/' + id;
  const readCase = async () => (await admin.request(path)).entry;
  assert.equal((await readCase()).cents, 7800);
  const ticket = (await member.request('tickets/706')).ticket;
  assert.equal(ticket.return_id, id);
  await member.request('tickets/706', { ...ticket, status: 'Resolved' }, 409);
  await member.request(path, { op: 'flag', version: 1, reason: 'Quantity mismatch' });
  await member.request(path, { op: 'receive', version: 2, disposition: 'Restock' }, 409);
  await member.request(path, { op: 'clear', version: 2 });
  await admin.request(path, { op: 'credit', version: 3 }, 409);
  const receive = { op: 'receive', version: 3, disposition: 'Restock' };
  await member.request(path, receive);
  await member.request(path, receive, 409);
  await member.request(path, { op: 'decline', version: 4, reason: 'Request withdrawn' }, 409);
  assert.equal((await admin.request('inventory/108')).item.stock, before.item.stock + 1);
  const credit = { op: 'credit', version: 4, cents: 1 };
  await member.request(path, credit, 403);
  assert.equal((await readCase()).status, 'Credit due');
  await admin.request(path, credit);
  await admin.request(path, credit, 409);
  assert.equal((await admin.request('tickets/706')).ticket.status, 'Resolved');
  assert.equal((await admin.request('orders/4183')).options.available, 1);
  await stop();
  await boot();
  const fresh = client();
  await fresh.request('login', owner);
  const customer = await fresh.request('customers/207');
  assert.equal(customer.customer.balance, startBalance + 7800);
  assert.equal(customer.credits.filter((c) => c.return_id === id).length, 1);
  const item = await fresh.request('inventory/108');
  assert.equal(item.movements.filter((m) => m.return_id === id).length, 1);
  assert.equal(item.item.stock, before.item.stock + 1);
  assert.equal((await fresh.request(path)).entry.status, 'Credited');
});
test('physical counts guard fulfillment and partial credits add up to the exact order total', async (t) => {
  const { admin } = await setup(t);
  const { id: item } = await admin.request('inventory', { name: 'Cable', stock: 2, minimum: 1 });
  const { id: customer } = await admin.request('customers', {
    name: 'Studio',
    contact: 'Sam',
    email: 'sam@example.test',
  });
  const { id } = await admin.request('orders', {
    customer: 'Studio',
    product: 'Cable',
    quantity: 3,
    cents: 1000,
  });
  const order = 'orders/' + id;
  await admin.request(order, { status: 'Ready', version: 1 });
  await admin.request(order, { status: 'Fulfilled', version: 2 }, 409);
  assert.equal((await admin.request(order)).order.status, 'Ready');
  const count = { stock: 5, minimum: 1, version: 2, reason: 'Count after delivery' };
  await admin.request('inventory/' + item, count);
  await admin.request(order, { status: 'Fulfilled', version: 2 });
  await admin.request('inventory/' + item, count, 409);
  const currentStock = async () => (await admin.request('inventory/' + item)).item.stock;
  assert.equal(await currentStock(), 2);
  const request = async () =>
    (await admin.request('returns', { orderId: id, reason: 'Wrong item', quantity: 1 })).id;
  const declined = await request();
  await admin.request('returns/' + declined, { op: 'decline', version: 1, reason: 'Request withdrawn' });
  assert.equal((await admin.request(order)).options.available, 3);
  for (let i = 0; i < 3; i++) {
    const path = 'returns/' + (await request());
    await admin.request(path, { op: 'receive', version: 1, disposition: 'Write-off' });
    await admin.request(path, { op: 'credit', version: 2 });
  }
  assert.equal(await currentStock(), 2);
  const result = await admin.request('customers/' + customer);
  assert.equal(result.customer.balance, 1000);
  assert.deepEqual(
    result.credits.map((c) => c.cents),
    [334, 333, 333],
  );
  await admin.request('returns', { orderId: id, reason: 'Wrong item', quantity: 1 }, 409);
  assert.equal((await admin.request('returns?status=Credited')).total, 3);
});
test('support notes, contact edits and new endpoints respect ownership, roles and revisions', async (t) => {
  const { admin, add, client } = await setup(t, { sample: true });
  const viewer = await add('Viewer', 'v@example.test');
  await viewer.request('catalog', null, 403);
  for (const name of ['customers', 'inventory', 'tickets', 'returns']) {
    await client().request(name, null, 401);
    await viewer.request(name, { role: 'Admin' }, 403);
    await viewer.request(name + '/1', {}, 403);
    assert.ok((await viewer.request(name)).rows.length);
  }
  await admin.request('customers/207', { contact: 'New contact', email: 'desk@example.test', version: 1 });
  await admin.request('customers/207', { contact: 'Stale', email: 'stale@example.test', version: 1 }, 409);
  const ticket = { subject: 'Delivery', request: 'Please check', priority: 'High', orderId: 4183 };
  await admin.request('tickets', { ...ticket, customerId: 201 }, 409);
  const { id } = await admin.request('tickets', ticket);
  const path = 'tickets/' + id;
  const edit = {
    status: 'In progress',
    priority: 'Urgent',
    owner: 1,
    version: 1,
    note: 'Checking\nwith dispatch',
  };
  await admin.request(path, { ...edit, owner: viewer.id }, 409);
  await admin.request(path, edit);
  await admin.request(path, edit, 409);
  const { ticket: saved, notes } = await admin.request(path);
  assert.equal(saved.assignee, owner.name);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].body, edit.note);
  const results = await admin.request('tickets?status=Urgent&q=Delivery');
  assert(results.rows.some((t) => t.id === id));
  assert.equal((await admin.request('customers?q=desk%40example.test')).rows[0].id, 207);
});

test('existing v1 orders keep their identity on upgrade without replaying stock or adding samples', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'nalika-migration-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const db = new DatabaseSync(join(directory, 'nalika.sqlite'));
  db.exec(`
   CREATE TABLE users(id INTEGER PRIMARY KEY);
   CREATE TABLE orders(id INTEGER PRIMARY KEY,customer TEXT,product TEXT,quantity INTEGER,
    cents INTEGER,status TEXT,created TEXT,version INTEGER);
   INSERT INTO orders VALUES
     (10,'Team A','Monitor',2,4465,'Fulfilled','2026-03-10',3),
     (11,'Team A','Monitor',1,2350,'Ready','2026-03-11',2),
     (12,'Team B','monitor',1,1265,'Cancelled','2026-03-12',2);
   PRAGMA user_version=1;
 `);
  const rows = db.prepare('SELECT * FROM orders ORDER BY id').all();
  db.close();
  for (let i = 0; i < 2; i++) {
    const upgraded = openStore(directory, true);
    try {
      assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version, 2);
      assert.deepEqual(upgraded.prepare('PRAGMA foreign_key_check').all(), []);
      assert.deepEqual(
        upgraded
          .prepare(
            `SELECT o.id,c.name AS customer,i.name AS product,o.quantity,o.cents,o.status,o.created,o.version
    FROM orders o JOIN customers c ON o.customer_id=c.id JOIN items i ON o.item_id=i.id ORDER BY o.id`,
          )
          .all(),
        rows,
      );
      assert.equal(upgraded.prepare('SELECT count(*) n FROM items WHERE stock IS NULL').get().n, 2);
      assert.equal(upgraded.prepare('SELECT count(*) n FROM tickets').get().n, 0);
      assert.equal(upgraded.prepare('SELECT count(*) n FROM movements').get().n, 0);
    } finally {
      upgraded.close();
    }
  }
});
