import test from 'node:test';
import assert from 'node:assert/strict';
import { workspace } from '../nalika/js/workspace/store.mjs';
import {
  assignees,
  can,
  historyFor,
  invitationState,
  findRecord,
  updateAccess,
  switchRole,
} from '../nalika/js/workspace/access-model.mjs?v=4.0.0-alpha.21';

class Memory {
  getItem(k) {
    return this[k];
  }
  setItem(k, v) {
    this[k] = v;
  }
  removeItem(k) {
    delete this[k];
  }
}
const open = () => workspace(new Memory());
const read = (db, id) => findRecord(db.load().data, id);
const run = (db, op, id, fields, now) =>
  updateAccess(db, op, { id, fields, version: id && read(db, id)?.revision }, now);
const invite = (db, now) => run(db, 'invite', null, { email: 'New@Example.org', role: 'Support' }, now).id;

test('invitations expire exactly after seven days and never send email', () => {
  const db = open(),
    start = Date.UTC(2026, 1, 25),
    expiry = start + 7 * 86400000;
  const id = invite(db, start);
  assert.equal(read(db, id).email, 'new@example.org');
  assert.equal(invitationState(read(db, id), expiry - 1), 'Pending');
  assert.equal(invitationState(read(db, id), expiry), 'Expired');
  assert.throws(() => run(db, 'accept', id, { name: 'Emil Cook' }, expiry), /pending/);
  run(db, 'renew', id, {}, expiry);
  run(db, 'revoke', id, {}, expiry + 1);
  assert.equal(read(db, id).status, 'Revoked');
  assert.throws(() => run(db, 'accept', id, { name: 'Emil Cook' }, expiry + 2));
  assert.throws(() => invite(db, expiry), /already exists/);
  run(db, 'renew', id, {}, expiry + 3);
  assert.throws(() => run(db, 'accept', id, { name: ' Avery   Chen ' }, expiry + 4), /in use/);
  run(db, 'accept', id, { name: 'Emil Cook' }, expiry + 5);
  assert.equal(invitationState(read(db, id), expiry + 6), 'Accepted');
  assert.throws(() => run(db, 'renew', id));
  assert.throws(() => run(db, 'revoke', id));
  assert.equal(historyFor(db.load().data, id).length, 5);
  assert.ok(assignees(db.load().data).includes('Emil Cook'));
});
test('old invitations retain identity, original issue time and history', () => {
  const db = open();
  db.change(
    'team',
    'USR-legacy',
    { status: 'Invited', name: 'old@example.com', role: 'Member' },
    'Created sample invitation',
    true,
  );
  const row = read(db, 'USR-legacy');
  assert.equal(row.created, db.load().activity[0].time);
  assert.equal(row.email, 'old@example.com');
  assert.equal(row.status, 'Pending');
  run(db, 'revoke', row.id);
  db.save('cleared', Date.now());
  assert.equal(db.load().activity.length, 0);
  assert.equal(historyFor(db.load().data, row.id).length, 2);
  db.reset();
  assert.equal(read(db, row.id), undefined);
});
test('member changes guard the current administrator, preserve assignments and reject stale edits', () => {
  const memory = new Memory(),
    a = workspace(memory),
    b = workspace(memory);
  assert.throws(() => run(a, 'suspend', 'ME'), /protected/);
  assert.throws(() => run(a, 'role', 'ME', { role: 'Viewer' }), /protected/);
  assert.throws(() => run(a, 'role', 'USR-0', { role: 'Administrator' }));
  const stale = { id: 'USR-2', fields: { role: 'Member' } };
  run(a, 'suspend', 'USR-2');
  assert.throws(() => updateAccess(b, 'role', stale), /changed/);
  assert.equal(read(b, 'USR-2').status, 'Suspended');
  assert.ok(!assignees(b.load().data).includes('Morgan Blake'));
  assert.throws(() => b.change('tickets', 'TKT-706', { owner: 'Morgan Blake' }, 'Assigned'), /active/);
  assert.equal(b.load().data.tickets.find((t) => t.id === 'TKT-702').owner, 'Morgan Blake');
  run(a, 'restore', 'USR-2');
  run(a, 'role', 'USR-2', { role: 'Billing' });
  assert.equal(read(b, 'USR-2').role, 'Billing');
  assert.match(historyFor(b.load().data, 'USR-2')[0].title, /Support to Billing/);
});
test('fixed roles and custom access apply to new writes in connected records', () => {
  const db = open();
  assert.equal(can('Viewer', 'browse'), true);
  assert.equal(can('Viewer', 'sessions'), false);
  assert.equal(can('Admin', 'unknown'), false);
  assert.equal(can('unknown', 'billing'), false);
  assert.throws(() => run(db, 'rules', 'Admin', { tickets: 'on' }));
  run(db, 'rules', 'Billing', { tickets: 'on', billing: 'on', admin: 'on' });
  assert.ok(can('Billing', 'tickets', db.load().data));
  assert.ok(!can('Billing', 'admin', db.load().data));
  try {
    switchRole('Billing');
    db.change('tickets', 'TKT-706', { owner: 'Jordan Lee' }, 'Assigned');
    db.change('customers', 'CUS-201', { plan: 'Team' }, 'Plan change');
    assert.throws(() => db.change('customers', 'CUS-201', { owner: 'Jordan Lee' }, 'Owner change'));
    assert.throws(() => invite(db));
    assert.throws(() => db.reset());
    switchRole('Viewer');
    assert.throws(() => db.change('tickets', 'TKT-706', { owner: 'Samira Bond' }, 'Assigned'));
    assert.throws(() => run(db, 'end', 'DEVICES', { device: 'others' }));
    assert.equal(db.load().data.tickets[0].owner, 'Jordan Lee');
  } finally {
    switchRole('Admin');
  }
});
test('sign out individual or all other samples, preserve the current session and guard concurrent edits', () => {
  const db = open();
  assert.throws(() => run(db, 'end', 'DEVICES', { device: 'here' }));
  run(db, 'end', 'DEVICES', { device: 'phone' });
  assert.throws(() => updateAccess(db, 'end', { id: 'DEVICES', fields: { device: 'others' } }), /changed/);
  run(db, 'end', 'DEVICES', { device: 'others' });
  assert.deepEqual(Object.keys(read(db, 'DEVICES').ended).sort(), ['office', 'phone', 'tablet']);
  assert.throws(() => run(db, 'end', 'DEVICES', { device: 'others' }));
  assert.equal(historyFor(db.load().data, 'DEVICES').length, 2);
  db.reset();
  assert.deepEqual(read(db, 'DEVICES').ended, {});
});
