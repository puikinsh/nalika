import test from 'node:test';
import assert from 'node:assert/strict';
import { workspace } from '../nalika/js/workspace/store.mjs';
import { switchRole } from '../nalika/js/workspace/access-model.mjs?v=4.0.0-alpha.21';
import {
  applyReturn,
  available,
  byId,
  exception,
  returnRows,
} from '../nalika/js/workspace/return-model.mjs?v=4.0.0-alpha.21';
import { compare } from '../nalika/js/workspace/reports.mjs';

class Memory {
  getItem(key) {
    return this[key];
  }
  setItem(key, value) {
    this[key] = value;
  }
  removeItem(key) {
    delete this[key];
  }
}
const id = 'RET-4183-1';
const request = {
  op: 'request',
  id,
  order: 'ORD-4183',
  ticket: 'TKT-706',
  reason: 'No longer needed',
  quantity: 1,
};
const receive = { op: 'receive', id, version: 1, disposition: 'Restock' };
const credit = { op: 'credit', id, version: 2 };
const second = { ...request, id: 'RET-4183-2', ticket: '' };
const left = (d) => available(d, byId(d.orders, request.order));
const stock = (d) => byId(d.inventory, 'SKU-108').stock;
const credits = (d) => d.credits.filter((c) => c.customer === 'CUS-207');
const totals = (d, report) => compare(d, { report }).current.map((c) => c.value);

test('one of two units follows its ticket, receipt, credit, report and activity after replay', () => {
  const mem = new Memory(),
    db = workspace(mem);
  const before = db.load().data;
  assert.equal(left(before), 2);
  assert.equal(stock(before), 38);
  const opened = db.postReturn(request);
  assert.equal(opened.amount, 78);
  assert.equal(opened.sku, 'SKU-108');
  assert.equal(stock(db.load().data), 38);
  assert.equal(left(db.load().data), 1);
  assert.throws(() => db.postReturn(request), /Another return/);
  assert.throws(() => db.postReturn({ ...credit, version: 1 }));
  assert.throws(() => db.postReturn({ ...receive, stock: 36 }), /Stock changed/);
  db.postReturn({ ...receive, stock: 38 });
  assert.equal(stock(db.load().data), 39);
  assert.equal(credits(db.load().data).length, 0);
  assert.throws(() => db.postReturn(receive));
  db.postReturn(credit);
  assert.throws(() => workspace(mem).postReturn(credit));
  for (const k of Object.keys(mem).filter((k) => k.includes('.change.'))) mem[k + '.copy'] = mem[k];
  const { data, activity } = workspace(mem).load();
  assert.equal(left(data), 1);
  assert.equal(stock(data), 39);
  assert.deepEqual(
    credits(data).map((c) => [c.caseId, c.id, c.order, c.ticket, c.amount]),
    [[id, 'CR-4183-1', 'ORD-4183', 'TKT-706', 78]],
  );
  assert.deepEqual(
    activity.map((a) => [a.kind, a.id]),
    Array(3).fill(['returns', id]),
  );
  assert.deepEqual(
    totals(data, 'returns').map((v, i) => v - totals(before, 'returns')[i]),
    [1, 1, 0, 78],
  );
  assert.deepEqual(totals(data, 'revenue'), totals(before, 'revenue'));
  assert.deepEqual(totals(data, 'fulfillment'), totals(before, 'fulfillment'));
  assert.equal(returnRows(data, { search: 'cr-4183-1' })[0].id, id);
});
test('only fulfilled units with a valid reason and matching open ticket can be reserved', () => {
  const db = workspace(new Memory());
  for (const fields of [
    { order: 'ORD-4201' },
    { ticket: 'TKT-705' },
    { ticket: 'TKT-R4185-1' },
    { ticket: 'unknown' },
    { reason: 'other' },
    ...[0, -1, 1.1, '1', 3].map((quantity) => ({ quantity })),
  ]) {
    assert.throws(() => db.postReturn({ ...request, ...fields }));
  }
  assert.equal(db.load().activity.length, 0);
  db.change('tickets', 'TKT-706', { status: 'Resolved' }, 'Closed');
  assert.throws(() => db.postReturn(request), /unresolved/);
  db.postReturn({ ...request, ticket: '', quantity: 2 });
  assert.equal(left(db.load().data), 0);
  assert.throws(() => db.postReturn(second), /quantity/);
  assert.throws(() => db.change('returns', id, { issued: 100 }, 'Invalid'));
});
test('write-off creates a linked ticket and credit without adding sellable units', () => {
  const db = workspace(new Memory());
  db.postReturn(request);
  assert.throws(() => db.postReturn({ ...second, quantity: 2 }), /quantity/);
  const row = db.postReturn(second);
  assert.equal(byId(db.load().data.tickets, row.ticket).order, request.order);
  db.postReturn({ ...receive, id: row.id, disposition: 'Write-off' });
  db.postReturn({ ...credit, id: row.id });
  const data = db.load().data;
  assert.equal(stock(data), 38);
  assert.equal(byId(data.returns, row.id).writtenOff, 1);
  assert.equal(credits(data)[0].amount, 78);
  assert.equal(left(data), 0);
});
test('flagging, clearing and declining preserve stock and allow a fresh request', () => {
  const db = workspace(new Memory());
  db.postReturn(request);
  db.postReturn({ op: 'flag', id, version: 1, reason: 'Missing parcel' });
  assert.equal(returnRows(db.load().data, { exceptions: '1', search: 'TKT-706' }).length, 1);
  assert.throws(() => db.postReturn({ ...receive, version: 2 }));
  db.postReturn({ op: 'clear', id, version: 2 });
  assert.throws(() => db.postReturn(receive));
  db.postReturn({ op: 'decline', id, version: 3, reason: 'Request withdrawn' });
  assert.equal(left(db.load().data), 2);
  assert.equal(db.postReturn({ ...second, quantity: 2 }).amount, 156);
  assert.throws(() => db.postReturn({ ...receive, version: 4 }));
  assert.equal(stock(db.load().data), 38);
  assert.equal(credits(db.load().data).length, 0);
});
test('exceptions and reporting use each step date, including previous periods', () => {
  const data = workspace(new Memory()).load().data;
  const day = 86400000,
    t = Date.UTC(2035, 0, 1);
  const r = applyReturn(data, request, t, 'Support');
  assert.equal(exception(r, t + 7 * day - 1), '');
  assert.equal(exception(r, t + 7 * day), 'Receipt overdue');
  applyReturn(data, receive, t + 8 * day, 'Member');
  assert.equal(exception(r, t + 10 * day - 1), '');
  assert.equal(exception(r, t + 10 * day), 'Credit overdue');
  applyReturn(data, credit, t + 10 * day, 'Billing');
  assert.equal(exception(r, t + 11 * day), '');
  const range = compare(data, { report: 'returns', from: '2035-01-11', to: '2035-01-12' });
  assert.deepEqual(
    range.current.map((m) => m.value),
    [0, 0, 0, 78],
  );
  assert.deepEqual(
    range.previous.map((m) => m.value),
    [0, 1, 0, 0],
  );
});
test('role previews enforce separate duties at commit time', () => {
  const db = workspace(new Memory());
  try {
    switchRole('Viewer');
    assert.throws(() => db.postReturn(request), /Viewer/);
    switchRole('Support');
    db.postReturn(request);
    assert.throws(() => db.postReturn(receive), /Support/);
    switchRole('Member');
    db.postReturn(receive);
    assert.throws(() => db.postReturn(credit), /Member/);
    switchRole('Billing');
    db.postReturn(credit);
    assert.deepEqual(
      byId(db.load().data.returns, id).steps.map((s) => s.actor),
      ['Support', 'Member', 'Billing'],
    );
  } finally {
    switchRole('Admin');
  }
});
test('failed writes leave no partial receipt or credit', () => {
  const mem = new Memory(),
    db = workspace(mem);
  for (const cmd of [request, receive, credit]) {
    const before = db.load();
    mem.setItem = () => {
      throw Error('Storage full');
    };
    assert.throws(() => db.postReturn(cmd), /Storage full/);
    assert.deepEqual(db.load(), before);
    delete mem.setItem;
    db.postReturn(cmd);
  }
  assert.equal(credits(db.load().data).length, 1);
});
