import test from 'node:test';
import { request as httpRequest } from 'node:http';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { start } from '../server.mjs';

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
    live = await start({ port: 0, directory, ...options });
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
  await admin.request('enroll', { ...owner, key });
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
