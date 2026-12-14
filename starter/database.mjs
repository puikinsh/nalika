import { upgrade, initializeTables } from './schema.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, realpathSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export { Problem, check, text, record } from './rules.mjs';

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
      if (version !== 0 && version !== 1) throw Error('Unsupported database version.');
      if (version === 1) upgrade(db);
      else initializeTables(db, sample);
      db.exec('PRAGMA user_version=2');
    });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
