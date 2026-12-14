import { activeExample, examplePrefix } from './examples.mjs?v=4.0.0-alpha.25';
import { day, fixtures, routes } from './model.mjs?v=4.0.0-alpha.25';

import {
  seedAccess,
  applyAccessEvent,
  permission,
  previewRole,
  requireAccess,
  switchRole,
  assignees,
} from './access-model.mjs?v=4.0.0-alpha.25';

import { allowed, applyReturn } from './return-model.mjs?v=4.0.0-alpha.25';
const prefix = activeExample ? examplePrefix(activeExample.key) : 'nalika.workspaces.v13.';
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
      if (evt.kind === 'returns') {
        // Validate on replay as well. A duplicated receipt cannot restore units twice.
        try {
          applyReturn(data, evt.fields, evt.time, evt.actor);
        } catch {
          continue;
        }
        if (evt.time > read('cleared', 0))
          activity.unshift({ kind: evt.kind, id: evt.id, title: evt.title, time: evt.time });
        continue;
      }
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
    if (kind === 'returns' || !Object.hasOwn(routes, kind)) throw Error('Unknown collection');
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
    // Keep dependent changes in replay order even when they share a millisecond.
    save(eventKey(time), {
      ...details,
      kind,
      id,
      fields,
      title,
      time,
      create,
    });
  }
  function eventKey(time) {
    const base = 'change.' + time + '.';
    const sequence = keys().filter((k) => k.startsWith(prefix + base)).length;
    return base + String(sequence).padStart(6, '0') + '.' + crypto.randomUUID();
  }
  function postReturn(command) {
    const role = previewRole(),
      { data } = load();
    if (!allowed(role, command.op, data))
      throw Error('This return action is unavailable in the ' + role + ' preview.');
    if (command.op === 'receive' && command.stock !== undefined) {
      const row = data.returns.find((r) => r.id === command.id);
      if (row && data.inventory.find((item) => item.id === row.sku)?.stock !== command.stock)
        throw Error('Stock changed. Close the dialog and check the new available quantity.');
    }
    const time = Date.now();
    const row = applyReturn(data, command, time, role);
    // One storage write represents the entire transition, including its stock or credit effect.
    save(eventKey(time), {
      kind: 'returns',
      id: row.id,
      time,
      actor: role,
      fields: command,
      title: row.steps.at(-1).title + ' · ' + row.id,
    });
    return row;
  }
  function reset() {
    requireAccess(previewRole(), 'admin');
    for (const k of keys()) storage.removeItem(k);
    if (!activeExample) switchRole('Admin');
  }
  return { load, change, read, save, reset, postReturn };
}
let storage;
try {
  if (typeof window !== 'undefined') storage = activeExample ? window.sessionStorage : window.localStorage;
  if (activeExample) {
    storage.setItem(prefix + 'probe', '1');
    storage.removeItem(prefix + 'probe');
  }
} catch {
  // Storage-disabled visitors can still complete an exercise on the current page.
  if (activeExample) {
    storage = Object.create({
      getItem(key) {
        return this[key];
      },
      setItem(key, value) {
        this[key] = value;
      },
      removeItem(key) {
        delete this[key];
      },
    });
  }
}
export const db = workspace(storage);
export const relevant = (e) => !activeExample && (!e.key || e.key.startsWith(prefix));
