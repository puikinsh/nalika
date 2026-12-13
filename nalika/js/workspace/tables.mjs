import { db } from './store.mjs';
import { href, day } from './model.mjs';
import { csv } from './reports.mjs';
import {
  data,
  page,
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
  field,
  select,
  form,
  tools,
  button,
  options,
  download,
  show,
  icon,
  filtered,
} from './ui.mjs';

const schemas = {
  orders: ['id', 'customer', 'date', 'channel', 'status', 'total'],
  customers: ['name', 'contact', 'plan', 'status', 'owner', 'seats', 'start', 'end'],
  tickets: ['subject', 'priority', 'status', 'owner', 'date', 'customer'],
  invoices: ['id', 'customer', 'date', 'due', 'plan', 'status', 'amount'],
  inventory: ['name', 'stock', 'min', 'price', 'status'],
  deals: ['name', 'customer', 'owner', 'stage', 'date', 'amount'],
  followups: ['name', 'customer', 'owner', 'date', 'status'],
  tasks: ['name', 'project', 'owner', 'status', 'date'],
  team: ['name', 'role', 'status'],
};
const titles = {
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
const choice = ['status', 'channel', 'owner', 'priority', 'plan', 'stage', 'project'];
const label = (kind, key) =>
  key === schemas[kind][0]
    ? titles[kind]
    : key === 'date'
      ? dates[kind]
      : key === 'min'
        ? 'Minimum'
        : key[0].toUpperCase() + key.slice(1);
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
  if (['priority', 'stage', 'status'].includes(key)) return tag(val);
  if (['price', 'total', 'amount'].includes(key)) return money(val);
  if (['date', 'start', 'end', 'due'].includes(key)) return date(val);
  return esc(val);
}
function columns(kind) {
  const hidden = (q.hide || '').split(',');
  return schemas[kind].filter((key, i) => !i || !hidden.includes(key));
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
export function matching(kind) {
  const keys = schemas[kind];
  let rows = data[kind].filter((r) =>
    keys.every(
      (key) =>
        !q[key] ||
        (choice.includes(key)
          ? value(kind, r, key) === q[key]
          : String(value(kind, r, key))
              .toLowerCase()
              .includes(q[key].toLowerCase())),
    ),
  );
  if (kind === 'tickets' && q.open) rows = rows.filter((r) => r.status !== 'Resolved');
  if (q.search)
    rows = rows.filter(
      (r) => filtered([{ ...r, company: r.customer ? customer(r.customer).name : '' }], q.search).length,
    );
  if (keys.includes(q.sort)) {
    const sort = (r) => String(value(kind, r, q.sort));
    rows.sort(
      (a, b) => sort(a).localeCompare(sort(b), 'en', { numeric: true }) * (q.dir === 'desc' ? -1 : 1),
    );
  }
  return rows;
}
export const tableKind = () => ({ orders: 'orders', customers: 'customers', support: 'tickets' })[page];
const views = () => db.read('views.' + page, []);
export const restoreView = (index) => params(views()[index]?.query || {}, {});
export function saveView(name) {
  if (!name.trim()) throw Error('Enter a view name.');
  const list = views().filter((v) => v.name !== name.trim());
  db.save('views.' + page, [...list, { name: name.trim(), query: { ...q, p: '' } }]);
}
export function tableAction(action) {
  const kind = tableKind();
  if (action === 'export-table') exportRows(kind, matching(kind), page, columns(kind));
  if (action === 'columns')
    show(
      'Visible columns',
      form(
        'columns',
        schemas[kind]
          .slice(1)
          .map(
            (k) =>
              `<label class="w-check"><input type="checkbox" name="${k}" ${columns(kind).includes(k) ? 'checked' : ''}>${label(kind, k)}</label>`,
          )
          .join(''),
        'Apply columns',
      ),
    );
  if (action === 'save-view')
    show(
      'Save this view',
      form(
        'save-view',
        field('View name', 'name', '', 'text', 'required maxlength="45"') +
          '<p>Filters, sorting and columns will be saved in this browser. Reusing a name updates that view.</p>',
        'Save view',
      ),
    );
  if (action === 'delete-view')
    show(
      'Manage views',
      form(
        'delete-view',
        select(
          'Remove saved view',
          'view',
          views().map((v, i) => [i, v.name]),
        ),
        'Remove view',
      ),
    );
}
export const removeView = (index) =>
  db.save(
    'views.' + page,
    views().filter((_, i) => i !== +index),
  );
export const hideFields = (fields) =>
  schemas[tableKind()]
    .slice(1)
    .filter((k) => !fields[k])
    .join(',');
export function dataTable(kind) {
  const rows = matching(kind),
    keys = schemas[kind],
    visible = columns(kind);
  const pages = Math.max(1, Math.ceil(rows.length / 10)),
    n = Math.min(pages, Math.max(1, parseInt(q.p) || 1));
  const filter = (key) =>
    choice.includes(key)
      ? select(
          label(kind, key),
          key,
          [['', 'All'], ...new Set(data[kind].map((r) => value(kind, r, key)))],
          q[key],
          'data-query',
        )
      : field(label(kind, key), key, q[key]);
  const primary = keys.filter((k) => choice.includes(k)),
    other = keys.filter((k) => !choice.includes(k));
  return `<div class="w-stack"><div class="w-between"><p>${rows.length} matching records</p>${tools(
    views().length
      ? `<select aria-label="Saved views" id="w-views"><option value="">Saved views</option>${options(views().map((v, i) => [i, v.name]))}</select>` +
          button('delete-view', 'Manage')
      : '',
    button('save-view', 'Save view', 'bookmark'),
    button('columns', 'Columns', 'layout-three-columns'),
    button('export-table', 'Export CSV', 'download'),
  )}</div><form class="w-filter" data-form="filter">${field('Search ' + kind, 'search', q.search, 'search', 'placeholder="Name, ID or keyword"')}${primary.map(filter).join('')}
  <details ${other.some((k) => q[k]) ? 'open' : ''}><summary>Column filters</summary><div class="w-filter">${other.map(filter).join('')}</div></details>
  <button class="w-btn" type="submit">Apply filters</button>${link(page + '.html', 'Clear filters')}</form>
  ${table(kind, rows.slice(10 * n - 10, 10 * n), visible, true)}
  <div class="w-between"><small>Page ${n} of ${pages}</small>${tools(n > 1 ? link(params({ p: n - 1 }), 'Previous', 'chevron-left', 'w-btn') : '', n < pages ? link(params({ p: n + 1 }), 'Next', 'chevron-right', 'w-btn') : '')}</div></div>`;
}
