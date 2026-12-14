// Shared by the browser workspace and the optional Node HTTP demo.
import { channels, day, fixtures, people } from './model.mjs?v=4.0.0-alpha.22';
import { csv } from './reports.mjs?v=4.0.0-alpha.22';

export const sizes = [10, 25, 50, 100];
export const gridColumns = {
  orders: ['id', 'customer', 'date', 'channel', 'status', 'total'],
  customers: ['name', 'contact', 'plan', 'status', 'owner', 'seats', 'start', 'end'],
  tickets: ['subject', 'priority', 'status', 'owner', 'date', 'customer'],
};
export const choices = ['status', 'channel', 'owner', 'priority', 'plan'];
export const gridNames = {
  orders: { id: 'Order', date: 'Placed' },
  customers: { name: 'Customer' },
  tickets: { subject: 'Ticket', date: 'Opened' },
};
export const title = (kind, key) => gridNames[kind][key] || key[0].toUpperCase() + key.slice(1);
export const visible = (kind, q) =>
  gridColumns[kind].filter((k, i) => !i || !(q.hide || '').split(',').includes(k));
export const valueOf = (row, key) => (key === 'customer' ? row.company : row[key]);
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function workspaceRows(data, kind) {
  const names = new Map(data.customers.map((c) => [c.id, c.name]));
  return data[kind].map((row) =>
    kind === 'customers'
      ? { ...row, status: row.end ? 'Churned' : row.trial ? 'Trial' : 'Active' }
      : { ...row, company: names.get(row.customer) },
  );
}
export function filterKey(kind, q) {
  return JSON.stringify([kind, q.source, q.search, q.open, ...gridColumns[kind].map((k) => q[k])]);
}
export function matchingRows(kind, rows, q) {
  const keys = gridColumns[kind];
  const filters = keys.filter((k) => q[k]);
  const needle = (q.search || '').trim().toLowerCase();
  const result = rows.filter((row) => {
    if (kind === 'tickets' && q.open && row.status === 'Resolved') return false;
    if (needle && !Object.values(row).join(' ').toLowerCase().includes(needle)) return false;
    return filters.every((key) => {
      const value = valueOf(row, key);
      return choices.includes(key)
        ? value === q[key]
        : String(value).toLowerCase().includes(q[key].toLowerCase());
    });
  });
  if (keys.includes(q.sort)) {
    const dir = q.dir === 'desc' ? -1 : 1;
    result.sort(
      (a, b) =>
        dir * collator.compare(valueOf(a, q.sort), valueOf(b, q.sort)) || collator.compare(a.id, b.id),
    );
  }
  return result;
}
export function pageOf(rows, q) {
  const size = sizes.includes(+q.size) ? +q.size : sizes[0];
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.max(1, Math.min(pages, Math.trunc(+q.p) || 1));
  const start = (page - 1) * size;
  return { total: rows.length, size, pages, page, start, rows: rows.slice(start, start + size) };
}
export function selectionTest({ all, ids }) {
  const keys = new Set(ids);
  return (row) => keys.has(row.id) !== all;
}
function allowed(kind, row, target) {
  if (kind === 'orders')
    return (
      (target === 'Ready' && row.status === 'Processing') ||
      (target === 'Fulfilled' && row.status === 'Ready')
    );
  return row.owner !== target && row.status !== (kind === 'tickets' ? 'Resolved' : 'Churned');
}
export const targets = (kind) => (kind === 'orders' ? ['Ready', 'Fulfilled'] : people);
const snapshot = (r) => [r.id, r.status, r.owner];

// Planning takes a fixed snapshot. Each chunk rechecks the affected rows before writing.
// A repeated request with the same plan and offset returns its first result.
export function gridSource(kind, read, write, choices=()=>targets(kind)) {
  const plans = new Map();
  function preview(rows, target) {
    if (!choices().includes(target)) throw Error('Invalid update.');
    const eligible = rows.filter((r) => allowed(kind, r, target)).map(snapshot);
    const token = crypto.randomUUID();
    if (plans.size >= 8) plans.delete(plans.keys().next().value);
    plans.set(token, { target, eligible, expires: Date.now() + 300000, offset: 0, receipts: new Map() });
    return {
      token,
      count: rows.length,
      eligible: eligible.length,
      skipped: rows.length - eligible.length,
      examples: eligible.slice(0, 3).map(([id]) => id),
    };
  }
  function apply({ token, offset }) {
    const plan = plans.get(token);
    if (!plan || plan.expires < Date.now()) throw Error('This review expired. Review the selection again.');
    if (plan.receipts.has(offset)) return plan.receipts.get(offset);
    if (offset !== plan.offset || offset >= plan.eligible.length) throw Error('Invalid batch position.');
    const current = new Map(read().map((r) => [r.id, r]));
    const group = plan.eligible.slice(offset, offset + 250);
    const failures = [];
    for (const [id, status, owner] of group) {
      const row = current.get(id);
      if (!row || row.status !== status || row.owner !== owner || !allowed(kind, row, plan.target)) {
        failures.push({ id, reason: 'Record changed after review' });
        continue;
      }
      try {
        write(id, kind === 'orders' ? { status: plan.target } : { owner: plan.target });
      } catch {
        failures.push({ id, reason: 'Could not save this record' });
      }
    }
    plan.offset += group.length;
    const receipt = { next: plan.offset, updated: group.length - failures.length, failures };
    plan.receipts.set(offset, receipt);
    return receipt;
  }
  return function request({ op, q = {}, selection, target, token, offset }) {
    if (op === 'apply') return apply({ token, offset });
    const rows = matchingRows(kind, read(), q);
    if (op === 'page') return pageOf(rows, q);
    const subset = selection ? rows.filter(selectionTest(selection)) : rows;
    if (op === 'preview') return preview(subset, target);
    if (op === 'export') {
      const keys = visible(kind, q);
      if (!keys.includes('id')) keys.unshift('id');
      return {
        text: csv(
          keys.map((k) => (k === 'id' ? 'ID' : title(kind, k))),
          subset.map((r) => keys.map((k) => valueOf(r, k))),
        ),
        count: subset.length,
      };
    }
    throw Error('Unknown table operation.');
  };
}

// A separate order book exercises paging and mutations without changing workspace reports.
export function sampleOrders(anchor = day()) {
  const { customers, inventory } = fixtures(anchor);
  const statuses = ['Ready', 'Processing', 'Fulfilled', 'Ready', 'Cancelled', 'Processing', 'Fulfilled'];
  const dates = Array.from({ length: 365 }, (_, i) => day(-i, anchor));
  return Array.from({ length: 10000 }, (_, i) => {
    const customer = customers[(i * 7 + Math.floor(i / 13)) % customers.length];
    const product = inventory[(i * 3 + Math.floor(i / 5)) % inventory.length];
    const quantity = 1 + ((i * 11) % 8);
    return {
      id: 'DEMO-' + (20000 - i),
      customer: customer.id,
      company: customer.name,
      date: dates[Math.floor((i * 365) / 10000)],
      channel: channels[(i + Math.floor(i / 9)) % channels.length],
      status: statuses[i % statuses.length],
      product: product.name,
      quantity,
      total: product.price * quantity,
    };
  });
}
export function sampleSource(rows = sampleOrders()) {
  const changes = new Map();
  const originals = new Map(rows.map((row) => [row.id, row]));
  return gridSource(
    'orders',
    () => rows.map((row) => changes.get(row.id) || row),
    (id, fields) => changes.set(id, { ...originals.get(id), ...fields }),
  );
}
