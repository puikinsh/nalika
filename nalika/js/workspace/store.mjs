import { day, fixtures, routes } from './model.mjs';

const prefix = 'nalika.workspaces.v13.';
const readJSON = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};
export function workspace(storage) {
  function read(key, fallback) {
    try {
      return readJSON(storage.getItem(prefix + key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function save(key, value) {
    if (!storage) throw Error('Browser storage is disabled');
    storage.setItem(prefix + key, JSON.stringify(value));
  }
  let anchor = read('start');
  if (!anchor) {
    anchor = day();
    try {
      save('start', anchor);
    } catch {
      /* read-only demo */
    }
  }
  const keys = () => (storage ? Object.keys(storage).filter((k) => k.startsWith(prefix)) : []);
  const changes = () =>
    keys()
      .filter((k) => k.startsWith(prefix + 'change.'))
      .sort();
  function load() {
    const data = fixtures(anchor),
      activity = [];
    for (const key of changes()) {
      const evt = readJSON(storage.getItem(key));
      if (!evt || !Object.hasOwn(routes, evt.kind) || !evt.id || !evt.fields) continue;
      const rows = data[evt.kind];
      const row = rows.find((r) => r.id === evt.id);
      if (row && evt.kind === 'tickets' && evt.fields.message) row.messages.push(evt.fields.message);
      else if (row) {
        if (evt.kind === 'orders' && evt.fields.status === 'Cancelled' && row.status !== 'Cancelled') {
          data.inventory.find((p) => p.id === row.product).stock += row.quantity;
        }
        Object.assign(row, evt.fields);
      } else if (evt.create) rows.unshift({ ...evt.fields, id: evt.id });
      if (evt.time > read('cleared', 0))
        activity.unshift({ kind: evt.kind, id: evt.id, title: evt.title, time: evt.time });
    }
    return { data, activity };
  }
  // Each successful write is a complete mutation. Independent changes in other
  // tabs never replace a serialized snapshot of the entire demo.
  function change(kind, id, fields, title, create = false) {
    if (!Object.hasOwn(routes, kind)) throw Error('Unknown collection');
    const time = Date.now();
    save('change.' + time + '.' + crypto.randomUUID(), { kind, id, fields, title, time, create });
  }
  function reset() {
    for (const k of keys()) storage.removeItem(k);
  }
  return { load, change, read, save, reset };
}
let storage;
try {
  if (typeof window !== 'undefined') storage = window.localStorage;
} catch {
  /* blocked by browser */
}
export const db = workspace(storage);
export const relevant = (e) => !e.key || e.key.startsWith(prefix);
