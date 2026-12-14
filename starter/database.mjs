import { upgrade } from './schema.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, realpathSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { day, fixtures } from '../nalika/js/workspace/model.mjs';

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function check(value, status = 400, message = 'Check the submitted fields.') {
  if (!value) throw new Problem(status, message);
}
export function text(value, limit = 100) {
  check(
    typeof value === 'string' && value.trim() && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value),
  );
  return value.trim();
}

// No awaits inside a write transaction. Recheck identity after any password work.
export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function record(db, actor, action, subject, orderId = null) {
  db.prepare('INSERT INTO history(actor,action,subject,order_id,at) VALUES (?,?,?,?,?)').run(
    actor,
    action,
    subject,
    orderId,
    Date.now(),
  );
}

export function openStore(directory, sample) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const dir = realpathSync(directory);
  const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
  if (dir === root || dir.startsWith(root + sep))
    throw Error('Choose a data directory outside the project.');
  if (process.platform !== 'win32' && statSync(dir).mode & 0o077) {
    throw Error('Use a private data directory (mode 0700).');
  }
  return initialize(new DatabaseSync(join(dir, 'nalika.sqlite')), sample);
}

// The demo process can never open or seed a file-backed workspace.
export function openDemoStore() {
  return initialize(new DatabaseSync(':memory:'), true);
}

function initialize(db, sample) {
  try {
    db.function('fold', { deterministic: true }, (value) => value.normalize('NFC').toLowerCase());
    db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
    transaction(db, () => {
      const version = db.prepare('PRAGMA user_version').get().user_version;
      if (version === 2) return;
      if (version === 1) return upgrade(db);
      if (version) throw Error('Unsupported database version.');
      db.exec(`
        CREATE TABLE users (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
          password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('Admin','Member','Viewer')),
          enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
        ) STRICT;
        CREATE TABLE sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT, digest TEXT UNIQUE NOT NULL,
          user_id INTEGER NOT NULL REFERENCES users(id), device TEXT NOT NULL,
          created INTEGER NOT NULL, seen INTEGER NOT NULL, expires INTEGER NOT NULL
        ) STRICT;
        CREATE INDEX by_user ON sessions(user_id);
        CREATE TABLE invitations (
          id INTEGER PRIMARY KEY AUTOINCREMENT, digest TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL, role TEXT NOT NULL CHECK(role IN ('Admin','Member','Viewer')),
          issuer INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
        ) STRICT;
        CREATE TABLE orders (
          id INTEGER PRIMARY KEY, customer TEXT NOT NULL, product TEXT NOT NULL,
          quantity INTEGER NOT NULL CHECK(quantity > 0), cents INTEGER NOT NULL CHECK(cents > 0),
          status TEXT NOT NULL CHECK(status IN ('Processing','Ready','Fulfilled','Cancelled')),
          created TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1
        ) STRICT;
        CREATE INDEX orders_queue ON orders(status, id);
        CREATE TABLE history (
          id INTEGER PRIMARY KEY, actor INTEGER NOT NULL REFERENCES users(id),
          action TEXT NOT NULL, subject TEXT NOT NULL,
          order_id INTEGER REFERENCES orders(id), at INTEGER NOT NULL
        ) STRICT;
        CREATE INDEX by_order ON history(order_id,id);
        PRAGMA user_version = 1;
      `);
      const seed = sample ? fixtures(day()) : null;
      if (seed) {
        const { orders, customers, inventory } = seed;
        const insert = db.prepare(
          'INSERT INTO orders(id,customer,product,quantity,cents,status,created) VALUES (?,?,?,?,?,?,?)',
        );
        for (const o of orders) {
          insert.run(
            Number(o.id.slice(4)),
            customers.find((c) => c.id === o.customer).name,
            inventory.find((p) => p.id === o.product).name,
            o.quantity,
            o.total * 100,
            o.status,
            o.date,
          );
        }
      }
      upgrade(db, seed);
    });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
