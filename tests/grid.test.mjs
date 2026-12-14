import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gridSource,
  sampleOrders,
  sampleSource,
  filterKey,
  workspaceRows,
  matchingRows,
} from '../nalika/js/workspace/grid-model.mjs';
import { fixtures } from '../nalika/js/workspace/model.mjs';

const all = { all: true, ids: [] };
const orders = sampleOrders('2026-12-14');
const run = sampleSource(orders);

test('10,000 rows, stable sorting, scoped search and page bounds', () => {
  const q = { channel: 'Retail', sort: 'total', dir: 'desc', size: '25', p: '2' };
  const a = run({ op: 'page', q: { ...q, p: '1' } });
  const b = run({ op: 'page', q });
  assert.equal(run({ op: 'page' }).total, 10000);
  assert.equal(a.total, orders.filter((r) => r.channel === 'Retail').length);
  assert.equal(b.rows.length, 25);
  assert.equal(new Set([...a.rows, ...b.rows].map((row) => row.id)).size, 50);
  assert.ok(a.rows.at(-1).total >= b.rows[0].total);
  assert.equal(run({ op: 'page', q: { size: '2000', p: '-1' } }).size, 10);
  assert.equal(run({ op: 'page', q: { p: '100001' } }).page, 1000);
  assert.equal(run({ op: 'page', q: { search: 'missing customer' } }).total, 0);
  assert.equal(filterKey('orders', q), filterKey('orders', { ...q, p: '9', sort: 'id', hide: 'total' }));
  assert.notEqual(filterKey('orders', q), filterKey('orders', { ...q, search: 'Studio' }));
});

test('export respects hidden fields, sorting, filters and excluded or explicit selections', () => {
  const q = {
    channel: 'Retail',
    sort: 'total',
    dir: 'asc',
    hide: 'customer,channel,date',
    size: '10',
    p: '3',
  };
  const result = run({ op: 'export', q });
  const records = matchingRows('orders', orders, q);
  assert.equal(result.count, records.length);
  const lines = result.text.trim().split('\r\n');
  assert.equal(lines.shift(), '"ID","Status","Total"');
  assert.deepEqual(
    lines,
    records.map((r) => `"${r.id}","${r.status}","${r.total}"`),
  );
  const ids = [records[1].id, records[51].id];
  assert.equal(run({ op: 'export', q, selection: { all: true, ids } }).count, records.length - 2);
  assert.equal(run({ op: 'export', q, selection: { all: false, ids } }).count, 2);
});

test('review excludes ineligible rows, uses fixed snapshots and replays a chunk exactly once', () => {
  const source = sampleSource(orders);
  const request = { op: 'preview', q: { status: 'Ready' }, selection: all, target: 'Fulfilled' };
  const one = source(request),
    two = source(request);
  assert.equal(one.eligible, orders.filter((r) => r.status === 'Ready').length);
  const apply = { op: 'apply', token: one.token, offset: 0 };
  const result = source(apply);
  assert.equal(result.updated, 250);
  assert.deepEqual(source(apply), result);
  assert.equal(source({ ...apply, token: two.token }).failures.length, 250);
  assert.throws(() => source({ ...apply, offset: 2 }));
  let offset = result.next;
  while (offset < one.eligible) offset = source({ ...apply, offset }).next;
  assert.equal(source({ op: 'page', q: { status: 'Ready' } }).total, 0);
  assert.equal(source({ op: 'preview', selection: all, target: 'Fulfilled' }).skipped, 10000);
  assert.throws(() => source({ ...request, target: 'Cancelled' }));
  assert.deepEqual(source(apply), result);
});

test('partial errors keep completed work and report stale or failed records by ID', () => {
  const rows = orders
    .filter((r) => r.status === 'Processing')
    .slice(0, 4)
    .map((r) => ({ ...r }));
  const writes = [];
  const request = gridSource(
    'orders',
    () => rows,
    (id, fields) => {
      if (id === rows[2].id) throw Error('Storage unavailable');
      writes.push(id);
      Object.assign(
        rows.find((r) => r.id === id),
        fields,
      );
    },
  );
  const plan = request({ op: 'preview', selection: all, target: 'Ready' });
  rows[0].status = 'Cancelled';
  const commit = { op: 'apply', token: plan.token, offset: 0 };
  const r = request(commit);
  assert.deepEqual(
    r.failures.map((e) => e.id),
    [rows[0].id, rows[2].id],
  );
  assert.equal(r.updated, 2);
  assert.deepEqual(request(commit), r);
  assert.equal(writes.length, 2);
});

test('assignment preserves resolved tickets, churned customers and unchanged owners', () => {
  const db = fixtures('2026-12-14');
  for (const kind of ['tickets', 'customers']) {
    const rows = workspaceRows(db, kind);
    const target = 'Avery Chen';
    const blocked = kind === 'tickets' ? 'Resolved' : 'Churned';
    const expected = rows.filter((r) => r.status !== blocked && r.owner !== target).map((r) => r.id);
    const changed = [];
    const request = gridSource(
      kind,
      () => rows,
      (id, fields) => {
        assert.equal(fields.owner, target);
        changed.push(id);
      },
    );
    const plan = request({ op: 'preview', selection: all, target });
    assert.equal(plan.eligible, expected.length);
    request({ op: 'apply', token: plan.token, offset: 0 });
    assert.deepEqual(changed, expected);
    assert.throws(() => request({ op: 'preview', selection: all, target: 'unknown' }));
  }
});
