import { db } from './store.mjs?v=4.0.0-alpha.23';
import { href } from './model.mjs?v=4.0.0-alpha.23';
import { previewRole } from './access-model.mjs?v=4.0.0-alpha.23';
import {
  reasons,
  flags,
  declines,
  states,
  available,
  allowed,
  nextId,
  matchingTicket,
  isOpen,
  exception,
  returnRows,
  orderCases,
  iso,
} from './return-model.mjs?v=4.0.0-alpha.23';
import { csv } from './reports.mjs?v=4.0.0-alpha.23';
import {
  data,
  main,
  modal,
  page,
  q,
  esc,
  icon,
  heading,
  panel,
  link,
  go,
  button,
  field,
  form,
  select,
  params,
  options,
  show,
  flash,
  date,
  money,
  sum,
  record,
  customer,
  empty,
  download,
  missing,
} from './ui.mjs?v=4.0.0-alpha.23';

const can = (op) => allowed(previewRole(), op, data);
const units = (n) => n + (n === 1 ? ' unit' : ' units');
const ref = (kind, id) => link(href(kind, id), id);
const caseRef = (r) => ref('returns', r.id);
const act = (op, text, ico, id = '', primary = false) =>
  button('rt-' + op, text, ico, id, primary ? 'w-primary' : '');
const create = (id) => (can('request') ? act('request', 'Start return', 'arrow-return-left', id, true) : '');
const badge = (r) =>
  `<span class="w-tag ${r.status === 'Credit due' ? 'warm' : r.status === 'Credited' ? 'good' : r.status === 'Declined' ? 'rt-muted' : ''}">${r.status}</span>`;
const media = (r) => {
  const images = [
    'display',
    'keyboard',
    'plug',
    'usb-drive',
    'columns',
    'laptop',
    'headphones',
    'lamp',
    'mic',
    'briefcase',
  ];
  const i = +r.sku.slice(4) - 101;
  return `<span class="rt-symbol" data-tint="${i % 4}">${icon(images[i] || 'box-seam')}</span>`;
};
const lines = (items) =>
  `<dl class="rt-lines">${items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const product = (r, detail) =>
  `<span class="rt-item">${media(r)}<span><strong>${esc(r.name)}</strong><small>${detail}</small></span></span>`;
const rowSummary = (r) =>
  `<div class="w-row rt-related"><div>${caseRef(r)}<small>${units(r.quantity)} · ${r.credit ? esc(r.credit) + ' · ' + money(r.issued) + ' credited · ' : ''}${r.received ? (r.restocked ? 'Restocked' : 'Written off') : esc(r.reason)}</small></div><div class="w-tools">${badge(r)}${go(href('returns', r.id), 'View case', 'arrow-right')}</div></div>`;
export function ticketOrders(t) {
  const recent = data.returns.filter((r) => r.ticket === t.id);
  const order = record('orders', t.order);
  const ready = data.orders.some((o) => matchingTicket(t, o) && available(data, o) > 0);
  const summary = order
    ? `<div class="w-between"><div>${ref('orders', order.id)} · ${esc(record('inventory', order.product).name)}<small>${order.quantity} purchased · ${money(order.total)} · ${available(data, order)} available to return</small></div>${ready ? create(t.id) : ''}</div>`
    : `<div class="w-between"><p>${ready ? 'Link a fulfilled order from this customer when opening a return.' : t.status === 'Resolved' ? 'Reopen this ticket before requesting a return.' : 'No eligible orders for this customer.'}</p>${ready ? create(t.id) : ''}</div>`;
  return panel('Order & returns', summary + recent.map(rowSummary).join(''));
}
export function orderReturns(o) {
  if (o.status !== 'Fulfilled') return '';
  const cases = orderCases(data, o.id),
    left = available(data, o);
  const tickets = data.tickets.filter((t) => t.order === o.id);
  return panel(
    'Returns',
    `<p>${left} of ${units(o.quantity)} available to return · ${money(sum(cases, 'issued'))} credited</p>
  ${tickets.length ? `<div class="w-tools">Support · ${tickets.map((t) => ref('tickets', t.id)).join(' ')}</div>` : ''}${cases.map(rowSummary).join('')}`,
    left ? create(o.id) : '',
  );
}
export function inventoryReturns(item) {
  const rows = data.returns.filter((r) => r.sku === item.id && r.received);
  if (!rows.length) return '';
  return panel(
    'Return receipts',
    rows
      .map(
        (r) =>
          `<div class="w-row"><div>${caseRef(r)} · ${date(r.received)}<small>${r.restocked ? 'Restocked' : 'Written off'} · ${units(r.quantity)}</small></div><b>+${r.restocked} available</b></div>`,
      )
      .join(''),
    go('returns.html?sku=' + item.id, 'All item returns', 'arrow-right'),
  );
}
export function customerCredits(c) {
  const rows = data.returns.filter((r) => r.customer === c.id);
  if (!rows.length) return '';
  const credits = data.credits.filter((r) => r.customer === c.id);
  const events = rows
    .flatMap((r) => r.steps.map((step) => ({ ...step, row: r })))
    .sort((a, b) => b.at - a.at);
  return (
    '<div id="customer-credits">' +
    panel(
      'Returns & account credit',
      `<div class="rt-balance"><div><strong class="w-number">${money(sum(credits, 'amount'))}</strong><p>Credit balance · ${credits.length} issued</p><small>Separate from subscription invoices.</small></div>
 <div>${events.map(({ row: r, op, title, at }) => `<div class="w-row rt-event"><div>${caseRef(r)} · ${esc(title)}<small>${esc(r.name)} · ${ref('orders', r.order)} · ${date(iso(at))}</small></div>${op === 'credit' ? `<strong>+${money(r.issued)}</strong>` : ''}</div>`).join('')}</div></div>`,
      go('returns.html?customer=' + c.id, 'All returns', 'arrow-right'),
    ) +
    '</div>'
  );
}
export function returnCsv(rows) {
  return csv(
    [
      'Return',
      'Ticket',
      'Order',
      'Customer ID',
      'Customer',
      'SKU',
      'Product',
      'Status',
      'Reason',
      'Opened',
      'Quantity',
      'Unit USD',
      'Requested USD',
      'Received',
      'Restocked',
      'Written off',
      'Credit ID',
      'Credit date',
      'Credited USD',
      'Exception',
    ],
    rows.map((r) => [
      r.id,
      r.ticket,
      r.order,
      r.customer,
      customer(r.customer).name,
      r.sku,
      r.name,
      r.status,
      r.reason,
      r.opened,
      r.quantity,
      r.unit,
      r.amount,
      r.received,
      r.restocked,
      r.writtenOff,
      r.credit,
      r.credited,
      r.issued,
      exception(r),
    ]),
  );
}
function list() {
  const rows = returnRows(data, q);
  if (!rows.length)
    return `<div class="rt-empty">${icon('search')}<h3>No matching cases</h3>${go('returns.html', 'Clear filters', 'arrow-counterclockwise')}</div>`;
  return `<div class="rt-head rt-row"><span>Return & item</span><span>Customer & order</span><span>Reason</span><span>Stage</span><span>Value</span><span></span></div>
 ${rows
   .map(
     (r) => `<a class="rt-row" href="${href('returns', r.id)}">
  ${product(r, r.id + ' · ' + date(r.opened))}
  <span class="rt-buyer">${esc(customer(r.customer).name)}<small>${r.order} · ${r.ticket}</small></span>
  <span class="rt-reason">${esc(r.reason)}${exception(r) ? `<small class="rt-issue">${icon('exclamation-triangle')} ${esc(exception(r))}</small>` : `<small>${r.credit || (r.writtenOff ? 'Written off' : r.restocked ? 'Restocked' : '')}</small>`}</span>
  <span class="rt-status">${badge(r)}</span>
  <span class="rt-amount"><strong>${money(r.amount)}</strong><small>${units(r.quantity)}</small></span>${icon('chevron-right')}
 </a>`,
   )
   .join('')}
 <div class="rt-foot w-between"><span role="status">${rows.length} ${rows.length === 1 ? 'case' : 'cases'}</span><b>${money(sum(rows, 'issued'))} credited</b></div>`;
}
function queue() {
  const all = data.returns,
    issues = all.filter((r) => exception(r));
  const metric = (title, val, ico, note, target) =>
    `<a class="w-panel rt-stat" href="${target}"><div>${icon(ico)}${title}</div><strong>${val}</strong><small>${note}</small></a>`;
  const requested = all.filter((r) => r.status === 'Requested'),
    due = all.filter((r) => r.status === 'Credit due');
  const selected = record('customers', q.customer) || record('inventory', q.sku);
  const summary = `<div class="rt-stats">
 ${metric('Awaiting receipt', requested.length, 'box-seam', units(sum(requested, 'quantity')) + ' expected', 'returns.html?status=Requested')}
 ${metric('Credit due', money(sum(due, 'amount')), 'wallet2', due.length + ' awaiting credit', 'returns.html?status=Credit+due')}
 ${metric('Credited', money(sum(all, 'issued')), 'check2-circle', data.credits.length + ' credits issued', 'returns.html?status=Credited')}
 ${metric('Exceptions', issues.length, 'exclamation-triangle', 'Flagged or overdue', 'returns.html?exceptions=1')}
 </div>`;
  const tabs = `<nav class="rt-tabs" aria-label="Case queue"><a href="${esc(params({ exceptions: '' }))}" ${q.exceptions ? '' : 'aria-current="page"'}>All cases</a>
 <a href="${esc(params({ exceptions: 1 }))}" ${q.exceptions ? 'aria-current="page"' : ''}>Exceptions</a></nav>`;
  return (
    heading(
      'Returns & credits',
      'Review incoming items and issue customer credits.',
      act('export', 'Export CSV', 'download') +
        (can('request') ? act('request', 'New return', 'plus-lg', '', true) : ''),
    ) +
    `<div class="rt-body">${summary}<section class="w-panel rt-list" aria-label="Return cases">
    <div class="rt-filters">${tabs}<div class="rt-controls">
    <label class="rt-search">${icon('search')}<input type="search" data-return-search value="${esc(NalikaLocale.t(q.search))}" placeholder="Search cases" aria-label="Search cases"></label>
    <select aria-label="Return stage" name="status" data-query>${options([['', 'All stages'], ...states], q.status)}</select></div></div>
    ${selected ? `<div class="rt-foot w-between">${esc(selected.name)} ${link('returns.html', 'Clear filter', 'x-lg')}</div>` : ''}
    ${q.exceptions ? '<p class="rt-caption">Flagged cases, requested items outstanding for seven days and credits waiting two days.</p>' : ''}
    <div id="rt-results">${list()}</div></section>
    <div class="w-between rt-sub"><small>Account credits are simulated. No refunds or emails are sent.</small>${link('reports.html?report=returns', 'Return reports', 'bar-chart')}</div></div>`
  );
}
function actionArea(r) {
  const active = isOpen(r),
    issue = exception(r);
  const next = r.status === 'Requested' ? 'receive' : 'credit';
  const hint = r.flag
    ? 'Resolve the flagged issue before continuing.'
    : r.status === 'Requested'
      ? 'Inspect the returned item and choose whether it goes back into available stock.'
      : r.status === 'Credit due'
        ? 'Inventory has been recorded. Issue the customer’s account credit to complete this return.'
        : r.status === 'Credited'
          ? 'Credit posted to the customer’s account. No payment was sent.'
          : 'This request is closed. No stock or customer credit was added.';
  const actions = active
    ? [
        !r.flag && can(next)
          ? act(
              next,
              next === 'receive' ? 'Receive items' : 'Issue credit',
              next === 'receive' ? 'box-seam' : 'wallet2',
              r.id,
              true,
            )
          : '',
        can('flag')
          ? act(
              r.flag ? 'clear' : 'flag',
              r.flag ? 'Clear issue' : 'Flag issue',
              r.flag ? 'check-lg' : 'flag',
              r.id,
              !!r.flag,
            )
          : '',
        r.status === 'Requested' && can('decline') ? act('decline', 'Decline', 'x-lg', r.id) : '',
      ].join('')
    : go(href('tickets', r.ticket), 'Review ticket', 'headset');
  return `<div class="rt-step"><div><h2 tabindex="-1">${issue ? `<span class="rt-issue">${icon('exclamation-triangle')} ${esc(issue)}</span>` : r.status === 'Requested' ? 'Awaiting receipt' : r.status === 'Credit due' ? 'Ready for credit' : r.status === 'Credited' ? 'Return complete' : 'Return declined'}</h2><p>${hint}</p>
 ${active && !r.flag && !can(next) ? `<small>Next step requires ${next === 'receive' ? 'order' : 'billing'} permissions.</small>` : ''}</div>
 ${actions ? `<div class="w-tools">${actions}</div>` : ''}</div>`;
}
function details(r) {
  if (!r) return missing('returns', 'returns');
  const item = record('inventory', r.sku),
    order = record('orders', r.order);
  const steps =
    r.status === 'Declined'
      ? [
          ['request', 'Requested'],
          ['decline', 'Declined'],
        ]
      : [
          ['request', 'Requested'],
          ['receive', 'Received'],
          ['credit', 'Credited'],
        ];
  const rail = `<ol class="rt-rail">${steps
    .map(([op, title], i) => {
      const step = r.steps.find((e) => e.op === op);
      return `<li class="${step ? 'rt-done' : ''}"><span>${step ? icon('check-lg') : i + 1}</span><div><b>${title}</b><small>${step ? date(iso(step.at)) : 'Pending'}</small></div></li>`;
    })
    .join('')}</ol>`;
  const history = `<ol class="rt-events">${r.steps.map((step) => `<li>${icon('clock-history')}<div><b>${esc(step.title)}</b><small>${esc(step.actor)} · ${new Date(step.at).toLocaleString(NalikaLocale.locale, { dateStyle: 'medium', timeStyle: 'short' })}</small></div></li>`).join('')}</ol>`;
  return (
    heading(
      'Return ' + r.id,
      customer(r.customer).name + ' · ' + date(r.opened),
      go('returns.html', 'All returns', 'arrow-left') + act('export', 'Export CSV', 'download', r.id),
    ) +
    `<div class="rt-body"><section class="w-panel rt-progress">${rail}${actionArea(r)}</section>
 <div class="rt-split"><div class="w-stack">
 ${panel(
   'Returned item',
   product(r, units(r.quantity) + ' of ' + order.quantity + ' ordered · ' + money(r.unit) + ' each') +
     lines([
       ['Reason', esc(r.reason)],
       ['Inventory', ref('inventory', r.sku) + ' · ' + item.stock + ' available'],
       [
         'Stock movement',
         r.restocked
           ? '+' + units(r.restocked) + ' restocked'
           : r.writtenOff
             ? units(r.writtenOff) + ' written off'
             : r.status === 'Declined'
               ? 'None'
               : 'Awaiting inspection',
       ],
       ['Remaining on order', units(available(data, order))],
     ]),
   badge(r),
 )}
 ${panel('Case history', history)}
 </div><div class="w-stack">
 ${panel(
   'Customer credit',
   `<div class="rt-total">${money(r.status === 'Declined' ? 0 : r.amount)}</div><p>${r.credit ? esc(r.credit) + ' · Issued ' + date(r.credited) : r.status === 'Declined' ? 'No credit issued' : 'Estimated account credit'}</p>` +
     lines([
       ['Customer', link(href('customers', r.customer), customer(r.customer).name)],
       [
         'Credit balance',
         money(
           sum(
             data.credits.filter((c) => c.customer === r.customer),
             'amount',
           ),
         ),
       ],
     ]) +
     go(href('customers', r.customer) + '#customer-credits', 'View customer timeline', 'arrow-up-right'),
 )}
 ${panel(
   'Linked records',
   lines([
     ['Support ticket', ref('tickets', r.ticket)],
     ['Order', ref('orders', r.order)],
     ['Order value', money(order.total)],
   ]),
 )}
 </div></div></div>`
  );
}
export function returnsPage() {
  return q.id ? details(record('returns', q.id)) : queue();
}

let candidates = [];
function orderOptions(orders) {
  return orders.map((o) => [o.id, o.id + ' · ' + record('inventory', o.product).name]);
}
function ticketSummary(ticket) {
  return ticket ? esc(ticket.subject) : 'Support will get a ticket linked to this order.';
}
function requestFields(order, ticket) {
  if (!order) return '<p>No eligible orders. Try another name or ID.</p>';
  const item = record('inventory', order.product);
  const tickets = data.tickets.filter((t) => matchingTicket(t, order));
  const target = tickets.find((t) => t.order === order.id);
  const left = available(data, order);
  return `<input type="hidden" name="case" value="${nextId(data, order.id)}">
 ${product({ sku: item.id, name: item.name }, customer(order.customer).name + ' · ' + date(order.date))}
 ${ticket ? `<input type="hidden" name="ticket" value="${ticket.id}"><div><b>Linked ticket · ${ticket.id}</b><small>${esc(ticket.subject)}</small></div>` : `<div>${select('Support ticket', 'ticket', [['', 'Create a linked ticket'], ...tickets.map((t) => t.id)], target?.id, 'data-return-ticket')}<small id="rt-ticket-subject" aria-live="polite">${ticketSummary(target)}</small></div>`}
 <div class="rt-pair">${select(
   'Units to return',
   'quantity',
   Array.from({ length: left }, (_, i) => String(i + 1)),
   '1',
   'data-return-qty',
 )}${select('Reason', 'reason', reasons)}</div>
 <div class="rt-summary"><div class="w-between"><b>Estimated credit</b><strong data-return-total aria-live="polite">${money(order.total / order.quantity)}</strong></div><small>${left} of ${units(order.quantity)} available · ${money(order.total / order.quantity)} each</small></div>
 <p>No stock or credit changes until the return is received and processed.</p>`;
}
function start(id) {
  const selected = record('orders', id),
    ticket = record('tickets', id);
  candidates = data.orders.filter(
    (o) =>
      available(data, o) > 0 &&
      (!q.customer || page !== 'returns' || o.customer === q.customer) &&
      (!q.sku || page !== 'returns' || o.product === q.sku) &&
      (!selected || o === selected) &&
      (!ticket || matchingTicket(ticket, o)),
  );
  const first = candidates.find((o) => o.id === 'ORD-4183') || candidates[0];
  if (!first) return show('Start return', empty('No eligible units remain for this request.'));
  show(
    'Start return',
    form(
      'rt-request',
      (candidates.length > 8
        ? field(
            'Find order',
            'lookup',
            '',
            'search',
            'data-return-lookup placeholder="Customer, order ID or item"',
          )
        : '') +
        (candidates.length === 1
          ? `<input type="hidden" name="order" value="${first.id}"><div class="w-between"><b>Fulfilled order</b>${first.id}</div>`
          : select('Fulfilled order', 'order', orderOptions(candidates), first.id, 'data-return-order')) +
        `<div class="w-stack" id="rt-request-fields">${requestFields(first, ticket)}</div>`,
      'Create return',
      ticket?.id || '',
    ),
  );
}
function receiveSummary(r, restock) {
  const item = record('inventory', r.sku);
  return lines([
    ['Available stock', item.stock + ' → ' + (item.stock + (restock ? r.quantity : 0))],
    ['Credit due', money(r.amount)],
  ]);
}
function review(op, r) {
  if (!r) throw Error('Return unavailable.');
  const header = product(r, units(r.quantity) + ' · ' + r.order + ' · ' + customer(r.customer).name);
  const configs = {
    receive: [
      'Receive items',
      `<input type="hidden" name="stock" value="${record('inventory', r.sku).stock}"><fieldset class="rt-choices"><legend>Inventory decision</legend>
     <label><input type="radio" name="disposition" value="Restock" required checked><span>Restock<small>Return sellable units to available stock.</small></span></label>
     <label><input type="radio" name="disposition" value="Write-off"><span>Write off<small>Keep damaged units out of available stock.</small></span></label></fieldset>
     <div id="rt-impact" aria-live="polite">${receiveSummary(r, true)}</div><p>Confirm after inspection. This records the stock decision and leaves credit pending.</p>`,
      'Confirm receipt',
    ],
    credit: [
      'Issue customer credit',
      lines([
        ['Order', ref('orders', r.order)],
        ['Inventory', r.restocked ? 'Restocked' : 'Written off'],
        ['Account credit', money(r.amount)],
      ]) +
        '<p>This adds a simulated credit to the customer’s balance. No money moves and no invoice changes.</p>',
      'Confirm ' + money(r.amount) + ' credit',
    ],
    flag: [
      'Flag issue',
      select('Review needed', 'reason', flags) + '<p>This pauses the return and places it in Exceptions.</p>',
      'Flag issue',
    ],
    clear: [
      'Clear issue',
      `<p>Resume processing after resolving “${esc(r.flag)}”. Overdue cases stay in Exceptions until the next step.</p>`,
      'Clear issue',
    ],
    decline: [
      'Decline return',
      select('Reason', 'reason', declines) +
        '<p>The units will be available for a new request. Stock and credit stay unchanged.</p>',
      'Decline return',
    ],
  };
  const [title, body, cta] = configs[op];
  show(
    title,
    form(
      'rt-' + op,
      `<input type="hidden" name="version" value="${r.steps.length}">${header}${body}`,
      cta,
      r.id,
    ),
  );
}
export function returnAction(op, id) {
  if (op === 'export') {
    const rows = id ? [record('returns', id)] : returnRows(data, q);
    download(id || 'returns', returnCsv(rows));
    return flash(rows.length + (rows.length === 1 ? ' case exported' : ' cases exported'));
  }
  if (!can(op)) throw Error('This return action is unavailable for this role.');
  if (op === 'request') return start(id);
  review(op, record('returns', id));
}
export function returnSubmit(op, f, v, render) {
  if (f.dataset.busy) return;
  const command =
    op === 'request'
      ? { op, id: v.case, order: v.order, ticket: v.ticket, quantity: Number(v.quantity), reason: v.reason }
      : {
          op,
          id: f.dataset.id,
          version: Number(v.version),
          reason: v.reason,
          disposition: v.disposition,
          stock: v.stock === undefined ? undefined : Number(v.stock),
        };
  const commit = () => {
    if (!modal.open || !f.isConnected) return;
    try {
      const r = db.postReturn(command);
      modal.close();
      if (page === 'returns' && q.id === r.id) {
        render();
        flash(r.steps.at(-1).title);
        const heading = main.querySelector('.rt-step h2');
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: 'center' });
      } else location.assign(href('returns', r.id));
    } catch (e) {
      f.querySelector('[role=alert]')?.remove();
      f.insertAdjacentHTML(
        'beforeend',
        `<p role="alert" tabindex="-1">${esc(e.name === 'QuotaExceededError' ? 'Storage is full. No changes were saved.' : e.message)}</p>`,
      );
      f.querySelector('[role=alert]').focus();
      delete f.dataset.busy;
      f.querySelector('[type=submit]').disabled = false;
    }
  };
  f.dataset.busy = '1';
  f.querySelector('[type=submit]').disabled = true;
  if (navigator.locks)
    navigator.locks.request('nalika-return-write', commit).catch(() => {
      if (f.isConnected) {
        delete f.dataset.busy;
        f.querySelector('[type=submit]').disabled = false;
        f.insertAdjacentHTML('beforeend', '<p role="alert">Could not save this step. Try again.</p>');
      }
    });
  else commit();
}
export function returnInput(el) {
  if (el.matches('[data-return-search]')) {
    const term = NalikaLocale.canonical(el.value, [
      ...reasons,
      ...flags,
      ...data.inventory.map((item) => item.name),
    ]);
    const url = params({ search: term });
    history.replaceState(null, '', url);
    q.search = term;
    document.getElementById('rt-results').innerHTML = list();
    for (const a of main.querySelectorAll('.rt-tabs a')) {
      const url = new URL(a.href);
      if (el.value) url.searchParams.set('search', term);
      else url.searchParams.delete('search');
      a.href = url;
    }
    return;
  }
  const f = el.form;
  if (!f) return;
  if (el.matches('[data-return-lookup],[data-return-order]')) {
    const control = f.elements.order;
    if (el.matches('[data-return-lookup]')) {
      const term = el.value.trim().toLowerCase();
      control.innerHTML = options(
        orderOptions(
          candidates.filter((o) =>
            [o.id, customer(o.customer).name, record('inventory', o.product).name]
              .join(' ')
              .toLowerCase()
              .includes(term),
          ),
        ),
        control.value,
      );
    }
    const order = record('orders', control.value);
    document.getElementById('rt-request-fields').innerHTML = requestFields(
      order,
      record('tickets', f.dataset.id),
    );
    f.querySelector('[type=submit]').disabled = !order;
  }
  if (el.matches('[data-return-ticket]'))
    document.getElementById('rt-ticket-subject').innerHTML = ticketSummary(record('tickets', el.value));
  if (el.matches('[data-return-qty]')) {
    const order = record('orders', f.elements.order.value);
    f.querySelector('[data-return-total]').textContent = money((+el.value * order.total) / order.quantity);
  }
  if (el.name === 'disposition' && f.dataset.form === 'rt-receive') {
    document.getElementById('rt-impact').innerHTML = receiveSummary(
      record('returns', f.dataset.id),
      el.value === 'Restock',
    );
  }
}
