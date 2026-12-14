import { gridColumns } from './grid-model.mjs?v=4.0.0-alpha.22';
import { href, day } from './model.mjs?v=4.0.0-alpha.22';
import { csv } from './reports.mjs?v=4.0.0-alpha.22';
import {
  data,
  q,
  esc,
  link,
  params,
  tag,
  customer,
  customerLink,
  date,
  money,
  state,
  empty,
  download,
} from './ui.mjs?v=4.0.0-alpha.22';

const schemas = {
  ...gridColumns,
  returns: ['id', 'order', 'customer', 'status', 'quantity', 'restocked', 'writtenOff', 'issued'],
  invoices: ['id', 'customer', 'date', 'due', 'plan', 'status', 'amount'],
  inventory: ['name', 'stock', 'min', 'price', 'status'],
  deals: ['name', 'customer', 'owner', 'stage', 'date', 'amount'],
  followups: ['name', 'customer', 'owner', 'date', 'status'],
  tasks: ['name', 'project', 'owner', 'status', 'date'],
  team: ['name', 'role', 'status'],
};
const titles = {
  returns: 'Return',
  customers: 'Customer',
  orders: 'Order',
  tickets: 'Ticket',
  invoices: 'Invoice',
  inventory: 'Product',
  tasks: 'Task',
  followups: 'Follow-up',
  deals: 'Deal',
  team: 'Member',
};
const dates = {
  orders: 'Placed',
  tickets: 'Opened',
  deals: 'Close date',
  invoices: 'Issued',
  tasks: 'Due',
  followups: 'Due',
};
const label = (kind, key) =>
  key === schemas[kind][0]
    ? titles[kind]
    : key === 'date'
      ? dates[kind]
      : key === 'min'
        ? 'Minimum'
        : { writtenOff: 'Written off', issued: 'Credited' }[key] || key[0].toUpperCase() + key.slice(1);
function value(kind, r, key) {
  if (key === 'customer') return customer(r.customer).name;
  if (key === 'project') return data.projects.find((p) => p.id === r.project).name;
  if (key === 'status') {
    if (kind === 'customers') return state(r);
    if (kind === 'inventory') return r.stock < r.min ? 'Low stock' : 'In stock';
    if (kind === 'followups') return r.done ? 'Done' : r.date < day() ? 'Overdue' : 'Due';
  }
  return r[key];
}
function cell(kind, r, key) {
  const val = value(kind, r, key);
  if (key === schemas[kind][0]) {
    const target = href(kind, r.id);
    return (
      link(target, val) +
      (key === 'id'
        ? ''
        : `<small>${esc(r.id)}${kind === 'tickets' ? ' · ' + esc(customer(r.customer).name) : ''}</small>`)
    );
  }
  if (key === 'customer') return customerLink(r.customer);
  if (kind === 'returns' && key === 'order') return link(href('orders', r.order), r.order);
  if (['priority', 'stage', 'status'].includes(key)) return tag(val);
  if (['price', 'total', 'amount', 'issued'].includes(key)) return money(val);
  if (['date', 'start', 'end', 'due'].includes(key)) return date(val);
  return esc(val);
}
export function table(kind, rows, keys = schemas[kind], sortable = false) {
  if (!rows.length) return empty();
  const head = keys
    .map((key) => {
      const active = sortable && q.sort === key;
      const name = label(kind, key);
      return `<th scope="col" ${active ? 'aria-sort="' + (q.dir === 'desc' ? 'descending' : 'ascending') + '"' : ''}>${sortable ? link(params({ sort: key, dir: active && q.dir !== 'desc' ? 'desc' : 'asc', p: '' }), name, active ? (q.dir === 'desc' ? 'arrow-down' : 'arrow-up') : 'arrow-down-up') : name}</th>`;
    })
    .join('');
  return `<div class="w-scroll" role="region" aria-label="${titles[kind]} records" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${rows.map((r) => `<tr>${keys.map((k) => `<td>${cell(kind, r, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export function exportRows(kind, rows, name, keys = schemas[kind]) {
  const fields = keys.includes('id') ? keys : ['id', ...keys];
  download(
    name,
    csv(
      fields.map((k) => (k === 'id' ? 'ID' : label(kind, k))),
      rows.map((r) => fields.map((k) => value(kind, r, k))),
    ),
  );
}
