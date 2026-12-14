import {
  esc,
  icon,
  money,
  when,
  date,
  head,
  empty,
  button,
  modal,
  input,
  submit,
  events,
  sections,
} from './views.js';

const screens = {
  customers: [
    'See order history, support requests and account credits.',
    'New customer',
    'person-plus',
    'Name or email',
    ['Customer', 'Orders', 'Open tickets', 'Credit'],
  ],
  inventory: [
    'Count stock and track every receipt or shipment.',
    'New item',
    'plus-lg',
    'Item or SKU',
    ['Item', 'On hand', 'Low at', 'Status'],
  ],
  tickets: [
    'Assign requests and follow up on open cases.',
    'New ticket',
    'plus-lg',
    'Ticket, order or customer',
    ['Ticket', 'Customer', 'Owner', 'Status'],
  ],
  returns: [
    'Receive items, review exceptions and issue account credit.',
    'New return',
    'plus-lg',
    'Return, order or customer',
    ['Return', 'Customer', 'Credit', 'Status'],
  ],
};
export const isQueue = (kind) => Object.hasOwn(screens, kind);
export function page(kind, grants) {
  const [desc, cta, ico, search] = screens[kind];
  return (
    head(
      sections[kind][1],
      desc,
      grants.orders
        ? button('new-' + kind, ico, cta, '', 'primary')
        : '<span class="label">View only</span>',
    ) +
    `<section class="panel records"><form class="tools" role="search" data-form="search" method="post">
 <label class="query">${icon('search')}<input type="search" aria-label="Search ${sections[kind][1]}" name="q" maxlength="100" placeholder="${search}"></label>
 <div class="pills" role="group" aria-label="Filter results"></div></form><div id="rows" aria-live="polite"></div></section>`
  );
}
const code = { customers: 'CUS', inventory: 'SKU', tickets: 'TKT', returns: 'RET', order: 'ORD' };
const tag = (s) => `<span class="status badge-${s.replaceAll(' ', '-')}">${esc(s)}</span>`;
const jump = (kind, id, title) =>
  `<button type="button" class="text-btn" data-action="${kind}" data-id="${id}">${esc(title || code[kind] + '-' + id)}</button>`;
const ticketName = (t) => (t.assignee && t.enabled ? esc(t.assignee) : 'Unassigned');
const pair = (title, sub) => `<strong>${esc(title)}</strong><small>${esc(sub)}</small>`;
const cells = {
  customers: (c) => [
    `<strong>${esc(c.name)}</strong><small><span class="wide-only">${esc(c.email || c.contact || 'CUS-' + c.id)}</span><span class="narrow-only">${esc(c.contact || 'CUS-' + c.id)}</span></small>`,
    compact(c.orders, 'order'),
    compact(c.tickets, 'ticket'),
    money(c.balance),
  ],
  inventory: (i) => [
    pair(i.name, 'SKU-' + i.id),
    i.stock === null ? '—' : compact(i.stock, 'unit'),
    'Min. ' + i.minimum,
    tag(i.status),
  ],
  tickets: (t) => [
    pair(t.subject, 'TKT-' + t.id + ' · ' + t.priority),
    esc(t.customer),
    ticketName(t),
    tag(t.status),
  ],
  returns: (r) => [
    pair(r.product, 'RET-' + r.id + ' · ORD-' + r.order_id + ' · Qty\u00a0' + r.quantity),
    esc(r.customer),
    money(r.cents),
    tag(r.flag ? 'Flagged' : r.status),
  ],
};
const compact = (n, name) =>
  `${n.toLocaleString('en-US')}<span class="narrow-only"> ${name}${n === 1 ? '' : 's'}</span>`;
export const pills = (counts, active) =>
  Object.entries(counts)
    .map(
      ([name, n]) =>
        `<button type="button" data-action="filter" data-id="${name}" aria-pressed="${(active || 'All') === name}">${name} <span>${n}</span></button>`,
    )
    .join('');
export function list(kind, { rows, total, page, last, size }, filtered) {
  if (!total)
    return (
      empty(
        'No matching records',
        filtered ? 'Try another search or filter.' : 'Your records will appear here.',
        sections[kind][0],
      ) +
      (filtered
        ? `<div class="clear">${button('clear', 'arrow-counterclockwise', 'Clear filters')}</div>`
        : '')
    );
  const start = (page - 1) * size + 1;
  return `<div class="record labels">${screens[kind][4].map((label) => `<span>${label}</span>`).join('')}</div>
 ${rows
   .map(
     (r) =>
       `<button type="button" class="record" data-action="${kind}" data-id="${r.id}">${cells[kind](r)
         .map((v) => `<span>${v}</span>`)
         .join('')}${icon('chevron-right')}</button>`,
   )
   .join('')}
 <div class="pager"><span>${start}–${start + rows.length - 1} of ${total}</span><div class="actions">
 <button class="control square" data-action="prev" aria-label="Previous page" ${page <= 1 ? 'disabled' : ''}>${icon('chevron-left')}</button>
 ${page} / ${last}
 <button class="control square" data-action="next" aria-label="Next page" ${page >= last ? 'disabled' : ''}>${icon('chevron-right')}</button>
 </div></div>`;
}
const data = (pairs) =>
  `<dl>${pairs
    .filter(Boolean)
    .map(([label, html]) => `<div><dt>${label}</dt><dd>${html}</dd></div>`)
    .join('')}</dl>`;
const group = (heading, rows, render) =>
  rows.length
    ? `<section class="related"><h3>${heading} · ${rows.length}</h3><ul>${rows.map((r) => `<li>${render(r)}</li>`).join('')}</ul></section>`
    : '';
const orders = (rows) =>
  group(
    'Orders',
    rows,
    (o) =>
      `<div>${jump('order', o.id)}<small>${esc(o.product)} · ${date(o.created)}</small></div><div>${money(o.cents)}<small>${o.status}</small></div>`,
  );
const tickets = (rows) =>
  group(
    'Support',
    rows,
    (t) => `<div>${jump('tickets', t.id)}<small>${esc(t.subject)}</small></div>${tag(t.status)}`,
  );
const returns = (rows) =>
  group(
    'Returns',
    rows,
    (r) =>
      `<div>${jump('returns', r.id)}<small>Qty ${r.quantity} · ${money(r.cents)}</small></div>${tag(r.flag ? 'Flagged' : r.status)}`,
  );
const form = (
  kind,
  id,
  content,
  label,
  version = '',
) => `<form method="post" data-form="operation" data-kind="${kind}" data-id="${id || ''}">
 ${version ? hidden('version', version) : ''}${content}${submit(label, 'check-lg')}</form>`;
const hidden = (key, val) => `<input type="hidden" name="${key}" value="${esc(val)}">`;
const select = (label, name, items, selected) =>
  `<label>${label}<select name="${name}">${items
    .map((item) => {
      const [key, value] = Array.isArray(item) ? item : [item, item];
      return `<option value="${esc(key)}" ${key === selected ? 'selected' : ''}>${esc(value)}</option>`;
    })
    .join('')}</select></label>`;
const note = (title, key, required) =>
  `<label>${title}<textarea rows="3" name="${key}" maxlength="1500" ${required ? 'required' : ''}></textarea></label>`;
const priorities = ['Low', 'Normal', 'High', 'Urgent'];
const contact = (c = {}) =>
  form(
    'customers',
    c.id,
    `${c.id ? '' : input('Customer name', 'name', 'maxlength="100"')}
 <label>Contact name<input name="contact" maxlength="100" value="${esc(c.contact || '')}"></label>
 <label>Contact email<input name="email" type="email" maxlength="254" value="${esc(c.email || '')}"></label>`,
    c.id ? 'Save contact' : 'Add customer',
    c.version,
  );
const stock = (i = {}) =>
  form(
    'inventory',
    i.id,
    `${i.id ? '' : input('Item name', 'name', 'maxlength="100"')}
 <div class="pair">${input('On hand', 'stock', `type="number" min="0" max="99999999" value="${i.stock ?? ''}"`)}${input('Low at', 'minimum', `type="number" min="0" max="99999999" value="${i.minimum ?? 5}"`)}</div>
 ${i.id ? input('Reason for count', 'reason', 'maxlength="140" placeholder="Stocktake or delivery"') : ''}
 <small>Enter the total on the shelf. Fulfillment and restocked returns update it automatically.</small>`,
    i.id ? 'Save count' : 'Add item',
    i.version,
  );
const openTicket = (orderId, customerId) =>
  modal(
    'New ticket',
    form(
      'tickets',
      0,
      `${orderId ? hidden('orderId', orderId) + '<strong>ORD-' + orderId + '</strong>' : customerId ? hidden('customerId', customerId) + '<strong>CUS-' + customerId + '</strong>' : input('Order number', 'orderId', 'placeholder="ORD-4183"')}
 ${input('Subject', 'subject', 'maxlength="120"')}${select('Priority', 'priority', priorities, 'Normal')}${note('Customer request', 'request', true)}`,
      'Open ticket',
    ),
  );
const requestButton = (o, tid = '') =>
  button('request-return', 'arrow-return-left', 'Request return', o.id + ':' + tid);
function request({ order: o, options }, tid) {
  if (!options.available) throw Error('Choose a fulfilled order with remaining units and no open return.');
  return modal(
    'Request return',
    `<p>ORD-${o.id} · ${esc(o.customer)}</p>${data([
      ['Item', esc(o.product)],
      ['Available', options.available + ' of ' + o.quantity],
      ['Order total', money(o.cents)],
    ])}
 ${form(
   'returns',
   0,
   hidden('orderId', o.id) +
     (tid ? hidden('ticketId', tid) : '') +
     input('Units to return', 'quantity', `type="number" min="1" max="${options.available}" value="1"`) +
     select('Return reason', 'reason', options.reasons) +
     `<small>${tid ? 'Linked to TKT-' + tid + '.' : 'A linked support ticket will open automatically.'} Account credit requires receipt and admin approval.</small>`,
   'Request return',
 )}`,
  );
}
function profile({ customer: c, credits, orders: os, tickets: ts, returns: rs }, edit) {
  return modal(
    esc(c.name),
    data([
      ['Customer', 'CUS-' + c.id],
      ['Contact', esc(c.contact || '—')],
      ['Email', esc(c.email || '—')],
      ['Credit issued', money(c.balance)],
    ]) +
      (edit
        ? `<div class="actions">${button('customer-ticket', 'headset', 'New ticket', c.id)}${button('customer-order', 'bag', 'New order', c.id)}</div><details><summary>Edit contact</summary>${contact(c)}</details>`
        : '') +
      group(
        'Credit ledger',
        credits,
        (r) =>
          `<div>${jump('returns', r.return_id, 'CR-' + r.id)}<small>${when(r.at)} · ${esc(r.actor || 'Sample')}</small></div><strong>${money(r.cents)}</strong>`,
      ) +
      tickets(ts) +
      returns(rs) +
      orders(os),
  );
}
function inventory({ item: i, movements, orders: os }, edit) {
  return modal(
    esc(i.name),
    `<div class="order-summary">SKU-${i.id}${tag(i.status)}</div>${data([
      ['On hand', i.stock ?? 'Not counted'],
      ['Low at', i.minimum],
    ])}
 ${edit ? `<details ${i.stock === null ? 'open' : ''}><summary>Update stock count</summary>${stock(i)}</details>` : ''}
 ${group('Recent movements', movements, (m) => `<div>${esc(m.reason)} ${m.return_id ? jump('returns', m.return_id) : m.order_id ? jump('order', m.order_id) : ''}<small>${esc(m.name)} · ${when(m.at)}</small></div><div>${m.delta > 0 ? '+' : ''}${m.delta}<small>${m.balance} on hand</small></div>`)}
 ${orders(os)}`,
  );
}
function support({ ticket: t, notes, owners, order: o, options }, edit) {
  const linked = t.return_id && ['Requested', 'Credit due'].includes(t.return_status);
  const stages = ['Open', 'In progress', 'Waiting', ...(linked ? [] : ['Resolved'])];
  return modal(
    'TKT-' + t.id,
    `<div class="order-summary"><strong>${esc(t.subject)}</strong>${tag(t.status)}</div>
 ${t.request ? `<p class="memo">${esc(t.request)}</p>` : ''}
 ${data([['Customer', jump('customers', t.customer_id, t.customer)], o && ['Order', jump('order', o.id)], t.return_id && ['Return', jump('returns', t.return_id, 'RET-' + t.return_id + ' · ' + t.return_status)], !edit && ['Assigned to', ticketName(t)], !edit && ['Priority', t.priority]])}
 ${edit && options?.available && !t.return_id && t.status !== 'Resolved' ? `<div class="actions">${requestButton(o, t.id)}</div>` : ''}
 ${
   edit
     ? form(
         'tickets',
         t.id,
         select(
           'Assigned to',
           'owner',
           [['', 'Unassigned'], ...owners.map((u) => [u.id, u.name])],
           t.enabled ? t.owner : null,
         ) +
           `<div class="pair">${select('Status', 'status', stages, t.status)}${select('Priority', 'priority', priorities, t.priority)}</div>` +
           note('Internal note', 'note') +
           (linked ? '<small>Close the return to resolve this ticket.</small>' : ''),
         'Save ticket',
         t.version,
       )
     : ''
 }
 ${group('Internal notes', notes, (n) => `<div class="memo">${esc(n.body)}<small>${esc(n.name)} · ${when(n.at)}</small></div>`)}`,
  );
}
function returnCase({ entry: r, flags, declines, item, events: history, credit }, grants) {
  const action = (op, label, content = '') =>
    form('returns', r.id, hidden('op', op) + content, label, r.version);
  const pending = r.status === 'Requested';
  const open = pending || r.status === 'Credit due';
  const needsCount = item.stock === null;
  let controls = '';
  if (open && grants.orders) {
    if (r.flag) controls = action('clear', 'Clear flag');
    else {
      controls = pending
        ? action(
            'receive',
            'Confirm receipt',
            select('Disposition', 'disposition', ['Restock', 'Write-off']) +
              `<small>${needsCount ? 'Set the opening count via the item above before choosing Restock.' : 'Restock adds units to inventory. Write-off leaves stock unchanged.'}</small>`,
          )
        : grants.admin
          ? action(
              'credit',
              'Issue ' + money(r.cents) + ' credit',
              '<small>This posts a customer account credit and resolves the ticket. No payment is sent.</small>',
            )
          : '<p>An administrator must issue this credit.</p>';
      controls += `<details><summary>Flag for review</summary>${action('flag', 'Flag return', select('Issue', 'reason', flags))}</details>`;
    }
    if (pending)
      controls += `<details><summary>Decline return</summary>${action('decline', 'Confirm decline', select('Reason', 'reason', declines))}</details>`;
  }
  return modal(
    'RET-' + r.id,
    `<div class="order-summary"><strong>${esc(r.reason)}</strong>${tag(r.status)}</div>
 ${r.flag ? `<p class="problem">${esc(r.flag)}</p>` : ''}
 ${data([['Customer', jump('customers', r.customer_id, r.customer)], ['Order', jump('order', r.order_id)], ['Support', jump('tickets', r.ticket_id)], ['Item', jump('inventory', r.item_id, r.product)], ['Units', r.quantity], ['Credit', money(r.cents)], r.disposition && ['Receipt', esc(r.disposition)], r.decline && ['Reason', esc(r.decline)], credit && ['Issued', 'CR-' + credit.id + ' · ' + when(credit.at)]])}
 ${controls}${history.length ? '<h3>Return history</h3>' + events(history, true) : ''}`,
  );
}
export function related({ order: o, tickets: ts, returns: rs, options, item }, edit) {
  return `<div class="actions">
 ${button('customers', 'person', 'Customer', o.customer_id)}
 ${button('inventory', 'boxes', item.stock === null ? (edit ? 'Count stock' : 'Inventory') : item.stock + ' on hand', o.item_id)}
 ${edit ? button('order-ticket', 'headset', 'New ticket', o.id) : ''}
 ${edit && options.available ? requestButton(o) : ''}</div>${tickets(ts)}${returns(rs)}`;
}
export async function render(action, id, api, grants) {
  switch (action) {
    case 'new-customers':
      return modal('New customer', contact());
    case 'new-inventory':
      return modal('New inventory item', stock());
    case 'new-tickets':
      return openTicket();
    case 'order-ticket':
      return openTicket(id);
    case 'customer-ticket':
      return openTicket(null, id);
    case 'new-returns':
      return modal(
        'New return',
        `<p>Find a fulfilled order or open a return directly from an order or support ticket.</p>
 <form method="post" data-form="lookup">${input('Order number', 'orderId', 'placeholder="ORD-4183"')}${submit('Check order')}</form>`,
      );
    case 'request-return': {
      const [oid, tid] = id.split(':');
      return request(await api('orders/' + oid), tid);
    }
    case 'customers':
      return profile(await api(action + '/' + id), grants.orders);
    case 'inventory':
      return inventory(await api(action + '/' + id), grants.orders);
    case 'tickets':
      return support(await api(action + '/' + id), grants.orders);
    case 'returns':
      return returnCase(await api(action + '/' + id), grants);
  }
}
export function orderNumber(value) {
  const id = String(value).trim().replace(/^ord-/i, '');
  if (!/^[1-9]\d{0,14}$/.test(id)) throw Error('Use an order number such as ORD-4183.');
  return id;
}
export async function save(form, fields, api) {
  const { kind, id } = form.dataset;
  if (fields.orderId) fields.orderId = Number(orderNumber(fields.orderId));
  for (const k of ['customerId', 'ticketId', 'stock', 'minimum', 'owner', 'version', 'quantity']) {
    if (k in fields) fields[k] = fields[k] === '' ? null : Number(fields[k]);
  }
  const result = await api(kind + (id ? '/' + id : ''), fields);
  return { kind, id: String(result.id) };
}
