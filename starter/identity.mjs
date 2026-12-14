import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { check, text, transaction, record } from './database.mjs';
import { can } from '../nalika/js/workspace/access-model.mjs';

const derive = promisify(scrypt);
export const minute = 60_000;
const absolute = 12 * 60 * minute;
const idle = 30 * minute;
const secret = () => randomBytes(32).toString('base64url');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const validKey = (key) => typeof key === 'string' && /^[a-zA-Z0-9_-]{43}$/.test(key);
const denied = 'Sign in again to continue.';
const invalid = 'This link has expired or has already been used.';
const invalidLogin = 'The email or password is incorrect.';
const roleNames = ['Admin', 'Member', 'Viewer'];

function emailAddress(value) {
  const email = text(value, 254).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, 'Enter a valid email address.');
  return email;
}
function password(value) {
  check(
    typeof value === 'string' && value.trim().length >= 15 && value.length <= 256,
    400,
    'Use a passphrase between 15 and 256 characters.',
  );
  return value;
}
function role(value) {
  check(roleNames.includes(value), 400, 'Choose an available role.');
  return value;
}
function device(agent = '') {
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox|FxiOS/.test(agent)
      ? 'Firefox'
      : /Chrome|CriOS/.test(agent)
        ? 'Chrome'
        : /Safari/.test(agent)
          ? 'Safari'
          : 'Browser';
  const os = ['Android', 'iPhone', 'iPad', 'Windows', 'Mac', 'Linux'].find((name) => agent.includes(name));
  return browser + (os ? ' on ' + os : '');
}
export function grants(user) {
  return { orders: can(user.role, 'orders'), admin: can(user.role, 'admin') };
}
export function allow(user, capability) {
  check(can(user.role, capability), 403, 'Your role cannot perform this action.');
}

async function passwordHash(value, salt) {
  const key = await derive(value, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  return 'scrypt-v1:' + salt + ':' + key.toString('hex');
}

// Only called on a fresh in-memory demo. Never derive display values from a user record.
export async function createDemoAccount(db) {
  if (
    db
      .prepare('PRAGMA database_list')
      .all()
      .some((row) => row.file) ||
    db.prepare('SELECT 1 FROM users LIMIT 1').get()
  )
    throw Error('A demo requires a new in-memory workspace.');
  const email = 'demo@nalika.test';
  let password;
  do {
    password = randomBytes(16).toString('base64url');
  } while (
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[-_]/.test(password)
  );
  const stored = await passwordHash(password, secret());
  const { lastInsertRowid: id } = db
    .prepare("INSERT INTO users(name,email,password,role) VALUES('Avery Chen',?,?,'Admin')")
    .run(email, stored);
  return { id, credentials: { email, password } };
}

export function identity(db, origin, demoId) {
  const secure = origin.startsWith('https:');
  const cookie = secure ? '__Host-nalika' : 'nalika_' + new URL(origin).port;
  const setCookie = (value) =>
    cookie +
    '=' +
    value +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    (value ? absolute / 1000 : 0) +
    (secure ? '; Secure' : '');
  const firstRun = () => !db.prepare('SELECT 1 FROM users LIMIT 1').get();
  const setup = firstRun() ? secret() : null;
  const setupUntil = Date.now() + 30 * minute;
  const limiter = new Map();
  let active = 0;
  // Bound memory use even for concurrent login attempts. A single-process starter.
  async function hash(value, salt = secret()) {
    check(active < 2, 429, 'Sign-in is busy. Please try again shortly.');
    active++;
    try {
      return await passwordHash(value, salt);
    } finally {
      active--;
    }
  }
  function throttle(key) {
    const now = Date.now();
    for (const [k, v] of limiter) if (v.until <= now) limiter.delete(k);
    for (const [name, max] of [
      ['global', 60],
      ['account:' + key, 8],
    ]) {
      const bucket = limiter.get(name) || { attempts: 0, until: now + minute };
      check(++bucket.attempts <= max, 429, 'Too many attempts. Try again in a minute.');
      limiter.set(name, bucket);
    }
  }
  async function verify(value, stored) {
    const result = await hash(value, stored?.split(':')[1]);
    return Boolean(stored && timingSafeEqual(Buffer.from(result), Buffer.from(stored)));
  }
  const readUser = db.prepare('SELECT * FROM users WHERE email=?');
  const readSession = db.prepare(`SELECT u.id,u.name,u.email,u.role,s.id AS session,s.seen
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.digest=? AND u.enabled=1 AND s.expires>? AND s.seen>?`);
  function current(req, optional = false) {
    const value = (req.headers.cookie || '')
      .split(/;\s*/)
      .find((s) => s.startsWith(cookie + '='))
      ?.slice(cookie.length + 1);
    const now = Date.now();
    const user = validKey(value) && readSession.get(digest(value), now, now - idle);
    if (!user && optional) return null;
    check(user, 401, denied);
    if (!optional && now - user.seen >= minute)
      db.prepare('UPDATE sessions SET seen=? WHERE id=?').run(now, user.session);
    user.csrf = digest('nalika/csrf/' + value);
    if (req.method !== 'GET')
      check(user.csrf === req.headers['x-csrf-token'], 403, 'Refresh the page and try again.');
    return user;
  }
  function issue(req, user, previous) {
    const value = secret();
    const now = Date.now();
    db.prepare('DELETE FROM sessions WHERE expires<=? OR seen<=? OR id=?').run(
      now,
      now - idle,
      previous?.session ?? null,
    );
    db.prepare('INSERT INTO sessions(digest,user_id,device,created,seen,expires) VALUES (?,?,?,?,?,?)').run(
      digest(value),
      user.id,
      device(req.headers['user-agent']),
      now,
      now,
      now + absolute,
    );
    record(db, user.id, 'Signed in', device(req.headers['user-agent']));
    return setCookie(value);
  }
  function invitation(key) {
    check(validKey(key), 410, invalid);
    if (firstRun()) {
      check(key === setup && Date.now() < setupUntil, 410, invalid);
      return { role: 'Admin' };
    }
    const invite = db
      .prepare(
        `SELECT i.id,i.email,i.role FROM invitations i JOIN users u ON u.id=i.issuer
      WHERE i.digest=? AND i.expires>? AND u.enabled=1 AND u.role='Admin'`,
      )
      .get(digest(key), Date.now());
    check(invite, 410, invalid);
    return invite;
  }
  async function enroll(req, form) {
    const { email, role } = invitation(form.key);
    const address = email || emailAddress(form.email);
    const name = text(form.name, 70);
    throttle(address);
    const stored = await hash(password(form.password));
    return transaction(db, () => {
      const inv = invitation(form.key);
      check(!readUser.get(address), 409, 'This email already has an account.');
      const id = db
        .prepare('INSERT INTO users(name,email,password,role) VALUES (?,?,?,?)')
        .run(name, address, stored, role).lastInsertRowid;
      if (inv.id) db.prepare('DELETE FROM invitations WHERE id=?').run(inv.id);
      record(db, id, inv.id ? 'Joined the team' : 'Created the workspace', role);
      return issue(req, { id }, current(req, true));
    });
  }
  async function login(req, form) {
    const email = emailAddress(form.email);
    check(typeof form.password === 'string' && form.password.length <= 256, 401, invalidLogin);
    throttle(email);
    const initial = readUser.get(email);
    const ok = await verify(form.password, initial?.password);
    return transaction(db, () => {
      const user = readUser.get(email);
      check(ok && user?.enabled && user.password === initial.password, 401, invalidLogin);
      limiter.delete('account:' + email);
      return issue(req, user, current(req, true));
    });
  }
  async function changePassword(req, form) {
    const actor = current(req);
    check(actor.id !== demoId, 403, 'The demo password is fixed for this run.');
    throttle(actor.email);
    const before = readUser.get(actor.email).password;
    check(
      typeof form.current === 'string' &&
        form.current.length <= 256 &&
        (await verify(form.current, before)),
      400,
      'Current password is incorrect.',
    );
    check(form.current !== form.password, 400, 'Choose a different password.');
    const next = await hash(password(form.password));
    return transaction(db, () => {
      const user = current(req);
      db.prepare('UPDATE users SET password=? WHERE id=?').run(next, user.id);
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
      record(db, user.id, 'Changed password', 'All prior sessions ended');
      return issue(req, user);
    });
  }
  function sessions(user) {
    const now = Date.now();
    return db
      .prepare(
        'SELECT id,device,created,seen,expires FROM sessions WHERE user_id=? AND expires>? AND seen>? ORDER BY seen DESC',
      )
      .all(user.id, now, now - idle)
      .map((s) => ({ ...s, current: s.id === user.session }));
  }
  function logout(user) {
    db.prepare('DELETE FROM sessions WHERE id=?').run(user.session);
    record(db, user.id, 'Signed out', 'Current session');
    return setCookie('');
  }
  function revoke(user, id) {
    check(Number.isSafeInteger(id) && user.session !== id);
    const result = db
      .prepare('DELETE FROM sessions WHERE id=? AND user_id=? RETURNING device')
      .get(id, user.id);
    check(result, 404, 'Session already ended.');
    record(db, user.id, 'Ended session', result.device);
  }
  function team(user) {
    allow(user, 'admin');
    return {
      users: db.prepare('SELECT id,name,email,role,enabled FROM users ORDER BY name').all(),
      invitations: db
        .prepare('SELECT id,email,role,expires FROM invitations WHERE expires>? ORDER BY id DESC')
        .all(Date.now()),
    };
  }
  function invite(user, form) {
    allow(user, 'admin');
    const email = emailAddress(form.email);
    const key = secret();
    check(!readUser.get(email), 409, 'This email already has an account.');
    db.prepare('DELETE FROM invitations WHERE expires<=?').run(Date.now());
    check(
      !db.prepare('SELECT 1 FROM invitations WHERE email=?').get(email),
      409,
      'Revoke the existing invitation first.',
    );
    db.prepare('INSERT INTO invitations(digest,email,role,issuer,expires) VALUES (?,?,?,?,?)').run(
      digest(key),
      email,
      role(form.role),
      user.id,
      Date.now() + 24 * 60 * minute,
    );
    record(db, user.id, 'Invited ' + form.role, email);
    return { link: origin + '/#join/' + key };
  }
  function withdraw(user, id) {
    allow(user, 'admin');
    const row = db.prepare('DELETE FROM invitations WHERE id=? RETURNING email').get(id);
    check(row, 404, 'Invitation already closed.');
    record(db, user.id, 'Revoked invitation', row.email);
  }
  function updateMember(user, id, form) {
    allow(user, 'admin');
    check(id !== demoId, 403, 'The demo administrator must remain available.');
    check(id !== user.id, 409, 'Another administrator must change your access.');
    const member = db.prepare('SELECT * FROM users WHERE id=?').get(id);
    check(member, 404, 'Member not found.');
    check(typeof form.enabled === 'boolean');
    check(member.enabled !== Number(form.enabled) || member.role !== form.role, 409, 'No changes to save.');
    db.prepare('UPDATE users SET enabled=?,role=? WHERE id=?').run(
      Number(form.enabled),
      role(form.role),
      id,
    );
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
    db.prepare('DELETE FROM invitations WHERE issuer=?').run(id);
    record(db, user.id, form.enabled ? 'Set role to ' + form.role : 'Suspended account', member.email);
  }
  return {
    setup,
    firstRun,
    current,
    login,
    invitation,
    enroll,
    sessions,
    logout,
    revoke,
    changePassword,
    team,
    invite,
    withdraw,
    updateMember,
  };
}
