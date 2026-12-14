import { day, fixtures, routes } from './model.mjs?v=4.0.0-alpha.19';

import {
  seedAccess,
  applyAccessEvent,
  permission,
  previewRole,
  requireAccess,
  switchRole,
  assignees,
} from './access-model.mjs';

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
  const accessStart = read('accessStart') || Date.now();
  if (!read('accessStart'))
    try {
      save('accessStart', accessStart);
    } catch {
      /* Storage is optional for viewing. */
    }
  const keys = () => (storage ? Object.keys(storage).filter((k) => k.startsWith(prefix)) : []);
  const changes = () =>
    keys()
      .filter((k) => k.startsWith(prefix + 'change.'))
      .sort();
  function load() {
    const data = fixtures(anchor),
      activity = [];
    seedAccess(data, accessStart);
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
      if (row || evt.create) applyAccessEvent(data, row || rows[0], evt);
      if (evt.time > read('cleared', 0))
        activity.unshift({ kind: evt.kind, id: evt.id, title: evt.title, time: evt.time });
    }
    return { data, activity };
  }
  // Each successful write is a complete mutation. Independent changes in other
  // tabs never replace a serialized snapshot of the entire demo.
  function change(kind, id, fields, title, create = false, details = {}) {
    if (!Object.hasOwn(routes, kind)) throw Error('Unknown collection');
    const role = previewRole();
    const checkOwner =
      ['customers', 'tasks', 'deals', 'followups', 'tickets'].includes(kind) &&
      Object.hasOwn(fields, 'owner');
    const data = role !== 'Admin' || checkOwner ? load().data : null;
    requireAccess(role, permission(kind, fields), data);
    if (
      checkOwner &&
      !(kind === 'tickets' && fields.owner === 'Unassigned') &&
      !assignees(data).includes(fields.owner) &&
      data[kind].find((r) => r.id === id)?.owner !== fields.owner
    )
      throw Error('This assignee is no longer active. Choose another teammate.');
    const time = Date.now();
    // Preserve ordering when two team operations share a millisecond.
    const sequence = details.revision
      ? keys().filter((k) => k.startsWith(prefix + 'change.' + time + '.')).length
      : 0;
    const suffix = details.revision ? String(sequence).padStart(6, '0') + '.' : '';
    save('change.' + time + '.' + suffix + crypto.randomUUID(), {
      ...details,
      kind,
      id,
      fields,
      title,
      time,
      create,
    });
  }
  function reset() {
    requireAccess(previewRole(), 'admin');
    for (const k of keys()) storage.removeItem(k);
    switchRole('Admin');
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
