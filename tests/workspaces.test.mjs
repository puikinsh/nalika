import test from 'node:test';
import assert from 'node:assert/strict';
import { fixtures, queue } from '../nalika/js/workspace/model.mjs';
import { compare, periods, csv } from '../nalika/js/workspace/reports.mjs?v=4.0.0-alpha.21';
import { workspace } from '../nalika/js/workspace/store.mjs';

const date = '2026-12-13';
test('ranges are inclusive, valid and adjacent in UTC', () => {
  assert.equal(periods('2026-02-29', date), null);
  assert.equal(periods(date, '2026-12-01'), null);
  assert.deepEqual(periods('2024-03-01', '2024-03-02').previous, { from: '2024-02-28', to: '2024-02-29' });
  assert.equal(periods(date, date).days, 1);
});
test('every report drills through to its selected rows', () => {
  const data = fixtures(date);
  for (const report of ['revenue', 'fulfillment', 'support']) {
    for (const period of ['previous', 'current']) {
      for (const metric of compare(data, { report }, date)[period]) {
        const { selected } = compare(data, { report, period, metric: metric.id }, date);
        assert.deepEqual(selected, metric);
        if (metric.unit === 'money')
          assert.equal(
            metric.value,
            metric.rows.reduce((s, r) => s + r.amount, 0),
          );
        if (metric.unit === 'count') assert.equal(metric.value, metric.rows.length);
      }
    }
  }
  assert.equal(
    compare(data, { report: 'revenue', metric: 'retention', from: '2001-01-01', to: '2001-02-01' }).selected
      .value,
    null,
  );
});
test('CSV preserves headers, quotes and multiline text and neutralizes formulas', () => {
  assert.equal(csv(['ID'], []), '"ID"\r\n');
  assert.equal(csv(['ID'], [['=A1'], ['a"b\nc']]), '"ID"\r\n"\'=A1"\r\n"a""b\nc"\r\n');
});
test('independent edits survive, log omits private text, reset is scoped', () => {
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
  const memory = new Memory();
  memory.other = 'user data';
  const a = workspace(memory),
    b = workspace(memory);
  const id = 'TKT-706';
  assert.ok(queue(a.load().data).some((x) => x.id === id));
  a.change('tickets', id, { owner: 'Avery Chen' }, 'Assigned ticket');
  b.change('tickets', id, { messages: ['private text'] }, 'Added reply');
  const { data, activity } = a.load();
  assert.equal(data.tickets[0].owner, 'Avery Chen');
  assert.equal(data.tickets[0].messages[0], 'private text');
  assert.equal(activity.length, 2);
  assert.ok(!JSON.stringify(activity).includes('private'));
  assert.ok(!queue(data).some((x) => x.id === id));
  a.reset();
  assert.equal(memory.other, 'user data');
  assert.equal(a.load().activity.length, 0);
});

test('retention includes start-day churn in the cohort and excludes signups on that day', () => {
  const data = {
    customers: [
      { id: 1, start: '2026-01-01', end: '2026-03-01' },
      { id: 2, start: '2026-01-01', end: '' },
      { id: 3, start: '2026-03-01', end: '' },
      { id: 4, start: '2026-01-01', end: '', trial: true },
    ],
    invoices: [],
  };
  const { selected } = compare(data, {
    report: 'revenue',
    metric: 'retention',
    from: '2026-03-01',
    to: '2026-03-31',
  });
  assert.equal(selected.value, 50);
  assert.deepEqual(
    selected.rows.map((c) => c.id),
    [2],
  );
});
test('snooze expires without mutating a record and reads survive', () => {
  const data = fixtures(date);
  const id = 'TKT-706';
  const flags = { [id]: { read: true, until: 101 } };
  assert.equal(queue(data, flags, date, 100).find((t) => t.id === id).later, true);
  const item = queue(data, flags, date, 101).find((t) => t.id === id);
  assert.equal(item.later, false);
  assert.equal(item.read, true);
});
test('failed writes do not record a successful change', () => {
  const store = workspace({
    getItem() {
      return null;
    },
    setItem() {
      throw Error('Storage unavailable');
    },
  });
  assert.throws(() => store.change('tickets', 'TKT-706', { status: 'Resolved' }, 'Updated ticket'));
  assert.equal(store.load().activity.length, 0);
  assert.equal(store.load().data.tickets[0].status, 'Open');
});
