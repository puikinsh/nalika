import { activeExample } from './examples.mjs?v=4.0.0-alpha.23';
import { day, channels, href, plans } from './model.mjs?v=4.0.0-alpha.23';
import { compare } from './reports.mjs?v=4.0.0-alpha.23';
import {
  data,
  q,
  esc,
  icon,
  heading,
  panel,
  grid,
  stats,
  progress,
  link,
  go,
  button,
  tools,
  range,
  rangeSelect,
  select,
  dateField,
  download,
  date,
  sum,
  money,
  params,
  state,
  record,
  missing,
  form,
  field,
  tag,
  empty,
} from './ui.mjs?v=4.0.0-alpha.23';
import { dataTable } from './data-grid.mjs?v=4.0.0-alpha.23';
import { table, exportRows } from './tables.mjs?v=4.0.0-alpha.23';

import { orderReturns, inventoryReturns, returnCsv } from './returns.mjs?v=4.0.0-alpha.23';
const currency = (n) => money(n);
const format = ({ value, unit }) =>
  value == null
    ? 'No cohort'
    : unit === 'money'
      ? money(value)
      : unit === 'percent'
        ? NalikaLocale.percent(value)
        : value;
const list = (rows, keys) => table('orders', rows, keys);
const reportLink = (report) => go('reports.html?report=' + report, 'Reports', 'bar-chart');
const ratio = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export function reportPage() {
  const { ranges, report, period, index, current, previous, selected } = compare(data, q);
  const span = (r) => date(r.from) + ' – ' + date(r.to);
  const reportUrl = (changes) =>
    params(
      { report, metric: selected.id, from: ranges.current.from, to: ranges.current.to, period, ...changes },
      activeExample ? { example: activeExample.key } : {},
    );
  const cards = current.map((c, i) => {
    const old = previous[i],
      diff = c.value - old.value;
    const change =
      old.value == null || c.value == null
        ? '—'
        : (diff > 0 ? '+' : '') +
          (c.unit === 'money'
            ? money(diff)
            : c.unit === 'percent'
              ? NalikaLocale.number(diff, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' pp'
              : diff);
    return `<a class="w-stat ${i === index ? 'w-selected' : ''}" href="${esc(reportUrl({ metric: c.id, period: 'current' }))}"><div>${c.label}${icon('arrow-up-right')}</div><strong>${format(c)}</strong><small>${change} · Previous ${format(old)}</small></a>`;
  });
  const values = [current[index], previous[index]];
  const bars = values.map((v, i) => {
    const id = i ? 'previous' : 'current',
      width = ratio(v.value, Math.max(...values.map((t) => t.value)));
    return `<a class="w-period ${period === id ? 'w-selected' : ''}" href="${esc(reportUrl({ period: id }))}"><div class="w-between"><b>${i ? 'Previous' : 'Current'} period</b><strong>${format(v)}</strong></div><progress max="100" value="${width}" aria-label="Relative value"></progress><small>${span(ranges[id])}</small></a>`;
  });
  return (
    heading(
      'Reports',
      'Compare equal periods and inspect the records behind each metric.',
      button('export-report', 'Export CSV', 'download', '', 'w-primary'),
    ) +
    tools(
      ...['Fulfillment', 'Revenue & retention', 'Support', 'Returns'].map((s, i) => {
        const id = ['fulfillment', 'revenue', 'support', 'returns'][i];
        return go(reportUrl({ report: id, metric: '', period: 'current' }), s, '', report === id);
      }),
    ) +
    `<form class="w-panel w-filter" data-form="dates">${select('Date range', 'preset', [['', 'Custom'], ...[7, 14, 30, 45, 90].map((n) => [String(n), 'Last ' + n + ' days'])], ranges.current.to === day() ? String(ranges.days) : '')}
    ${dateField('From', 'from', ranges.current.from)}${dateField('To', 'to', ranges.current.to)}<button class="w-btn" type="submit">Apply dates</button><small>${ranges.days} days · UTC</small></form>` +
    grid(cards, 'w-four') +
    panel(selected.label, grid(bars), '', selected.description) +
    panel(
      (period === 'current' ? 'Current' : 'Previous') + ' period · ' + selected.rows.length + ' records',
      table(selected.kind, selected.rows),
      tools(
        ...['current', 'previous'].map((id) =>
          go(
            reportUrl({ period: id }),
            id === 'current' ? 'Current' : NalikaLocale.lang === 'en' ? 'Previous' : 'Previous period',
            '',
            period === id,
          ),
        ),
      ),
    )
  );
}
export function exportReport() {
  const { selected, period, ranges, report } = compare(data, q);
  if (report === 'returns')
    return download(
      [report, selected.id, period, ranges[period].from, ranges[period].to].join('-'),
      returnCsv(selected.rows),
    );
  exportRows(
    selected.kind,
    selected.rows,
    [report, selected.id, period, ranges[period].from, ranges[period].to].join('-'),
  );
}
function chart(points, style) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const line = points
    .map(({ value }, i) => `${(i * 600) / (points.length - 1)},${178 - (165 * value) / max}`)
    .join(' ');
  return `<div class="w-chart"><div class="w-scale">${[1, 0.5, 0].map((n) => `<span>${money(Math.round(n * max))}</span>`).join('')}</div>
    <div class="w-plot">${
      style === 'line'
        ? `<svg viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sales" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs><polygon points="0,180 ${line} 600,180" fill="url(#sales)"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`
        : points
            .map(
              (p) =>
                `<div title="${p.label} · ${money(p.value)}" style="height:${(p.value / max) * 100}%"></div>`,
            )
            .join('')
    }</div>
    <div class="w-axis ${style === 'bar' ? 'w-months' : ''}">${points
      .filter(
        (p, i) =>
          style === 'bar' ||
          i === points.length - 1 ||
          (i % Math.ceil(points.length / 5) === 0 && i < points.length - 2),
      )
      .map((p) => `<small>${p.label}</small>`)
      .join('')}</div></div>
    <details><summary>View chart data</summary>${points.map((p) => `<div class="w-between"><span>${p.label}</span><b>${money(p.value)}</b></div>`).join('')}</details>`;
}
export const matchingOrders = () =>
  data.orders.filter(
    (r) => r.date >= day(1 - range()) && r.date <= day() && (!q.channel || q.channel === r.channel),
  );
export function commerce() {
  const rows = matchingOrders(),
    sales = rows.filter((r) => r.status !== 'Cancelled');
  const total = sum(sales, 'total'),
    stock = data.inventory.filter((p) => p.stock < p.min);
  const credits = sum(
    data.credits.filter((c) => rows.some((o) => o.id === c.order)),
    'amount',
  );
  const points = Array.from({ length: range() }, (_, i) => {
    const d = day(1 - range() + i);
    return {
      label: NalikaLocale.date(d, 'short'),
      value: sum(
        sales.filter((r) => r.date === d),
        'total',
      ),
    };
  });
  return (
    heading(
      'Commerce operations',
      'Track sales, fulfill orders and keep inventory moving.',
      tools(
        reportLink('fulfillment'),
        go('returns.html', 'Returns', 'arrow-return-left'),
        go('inventory.html', 'Inventory', 'boxes'),
        button('export-orders', 'Export orders', 'download', '', 'w-primary'),
      ),
    ) +
    `<div class="w-panel w-filter">${rangeSelect()}${select('Channel', 'channel', [['', 'All channels'], ...channels], q.channel, 'data-query')}<small>${date(day(1 - range()))} – ${date(day())}</small></div>` +
    stats([
      ['Order sales', currency(total), 'cash-stack', 'Before credits · excludes cancellations'],
      ['Orders', rows.length, 'bag', 'All orders', 'orders.html'],
      [
        'Ready to ship',
        rows.filter((r) => r.status === 'Ready').length,
        'truck',
        'All ready orders',
        'orders.html?status=Ready',
      ],
      ['Needs restock', stock.length, 'boxes', 'Review stock', 'inventory.html?low=1'],
    ]) +
    grid(
      [
        panel('Sales over time', chart(points, 'line')),
        panel(
          'Sales by channel',
          channels
            .map((c) => {
              const value = sum(
                sales.filter((r) => r.channel === c),
                'total',
              );
              return progress(c, ratio(value, total), money(value), params({ channel: c }));
            })
            .join(''),
        ),
      ],
      'w-wide',
    ) +
    panel(
      'Return credits',
      `<p>${money(credits)} issued against these orders · ${money(total - credits)} after credits</p>`,
      reportLink('returns'),
    ) +
    panel('Recent orders', list(rows.slice(0, 6)), go('orders.html', 'All orders', 'arrow-right'))
  );
}
export const orders = () =>
  heading(
    'Orders',
    'Track orders across sales channels.',
    go('returns.html', 'Returns', 'arrow-return-left') + go('commerce.html', 'Commerce', 'bag'),
  ) + dataTable();
export function orderPage() {
  const r = q.id ? record('orders', q.id) : data.orders[0];
  if (!r) return missing('orders', 'orders');
  const item = record('inventory', r.product),
    c = record('customers', r.customer);
  return (
    heading('Order ' + r.id, r.channel + ' · ' + date(r.date), go('orders.html', 'Orders', 'arrow-left')) +
    grid([
      panel(
        'Order summary',
        `<h3>${esc(item.name)}</h3><p>${r.quantity} × ${money(item.price)}</p><strong class="w-number">${money(r.total)}</strong>`,
        tag(r.status),
      ),
      panel(
        'Customer',
        `<h3>${link(href('customers', c.id), c.name)}</h3><p>${esc(c.contact)} · ${esc(c.email)}</p>`,
      ),
    ]) +
    orderReturns(r) +
    panel(
      'Fulfillment',
      ['Cancelled', 'Fulfilled'].includes(r.status)
        ? tag(r.status)
        : form(
            'order',
            select(
              'Next status',
              'status',
              r.status === 'Processing' ? ['Ready', 'Cancelled'] : ['Fulfilled', 'Cancelled'],
            ),
            'Update order',
            r.id,
            'w-filter',
          ),
      '',
      'Items are reserved when an order is placed. Cancelling returns the units to stock.',
    )
  );
}
export function inventory() {
  const r = q.id ? record('inventory', q.id) : null;
  return (
    heading(
      'Inventory',
      'Monitor available stock and reorder thresholds.',
      go('commerce.html', 'Commerce', 'bag'),
    ) +
    (r
      ? panel(
          r.name,
          form(
            'stock',
            `<input type="hidden" name="before" value="${r.stock}">` +
              field('Available units', 'stock', r.stock, 'number', 'min="0" max="99999" required') +
              field('Minimum stock', 'min', r.min, 'number', 'min="1" max="99999" required'),
            'Update stock',
            r.id,
            'w-filter',
          ),
          tag(r.id),
        )
      : '') +
    (r ? inventoryReturns(r) : '') +
    panel(
      'Stock levels',
      table(
        'inventory',
        data.inventory.filter((r) => !q.low || r.stock < r.min),
      ),
      go(q.low ? 'inventory.html' : 'inventory.html?low=1', q.low ? 'All stock' : 'Low stock'),
    )
  );
}
export function billing() {
  const paid = data.customers.filter((c) => state(c) === 'Active');
  const recurring = (rows) => rows.reduce((s, c) => s + plans[c.plan], 0);
  const months = [3, 6, 12].includes(+q.months) ? +q.months : 6;
  const points = Array.from({ length: months }, (_, i) => {
    const d = new Date(day());
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - months + i + 2);
    const end = i === months - 1 ? day() : day(-1, d.toISOString().slice(0, 10));
    return {
      label: NalikaLocale.date(end, 'month'),
      value: recurring(data.customers.filter((c) => !c.trial && c.start <= end && (!c.end || c.end > end))),
    };
  });
  return (
    heading(
      'SaaS & Billing',
      'Track subscriptions, revenue and account health in one workspace.',
      tools(
        reportLink('revenue'),
        go('returns.html?status=Credit+due', 'Credits due', 'wallet2'),
        go('team.html', 'Workspace', 'gear'),
        go('customers.html', 'View customers', 'people', true),
      ),
    ) +
    stats([
      [
        'Monthly recurring revenue',
        money(recurring(paid)),
        'wallet2',
        'Review paid subscriptions',
        'subscriptions.html',
      ],
      ['Paid accounts', paid.length, 'people', 'View active accounts', 'customers.html?status=Active'],
      [
        'Accounts churned',
        data.customers.filter((c) => c.end).length,
        'graph-down-arrow',
        'View churned accounts',
        'customers.html?status=Churned',
      ],
      [
        'Seats in use',
        ratio(sum(paid, 'used'), sum(paid, 'seats')) + '%',
        'person-badge',
        sum(paid, 'used') + ' of ' + sum(paid, 'seats') + ' seats',
      ],
    ]) +
    grid(
      [
        panel(
          'Recurring revenue',
          chart(points, 'bar'),
          select(
            'Chart range',
            'months',
            [3, 6, 12].map((m) => [String(m), 'Last ' + m + ' months']),
            String(months),
            'data-query',
          ),
          'Month-end accounts at current plan rates.',
        ),
        panel(
          'Plan usage',
          Object.keys(plans)
            .map((name) => {
              const rows = paid.filter((c) => c.plan === name);
              return progress(
                name,
                ratio(sum(rows, 'used'), sum(rows, 'seats')),
                rows.length + ' accounts · ' + sum(rows, 'used') + ' of ' + sum(rows, 'seats') + ' seats',
                'customers.html?status=Active&plan=' + name,
              );
            })
            .join(''),
          '',
          'Active seats across paid accounts.',
        ),
      ],
      'w-wide',
    ) +
    panel(
      'Invoices to review',
      table(
        'invoices',
        data.invoices.filter((r) => r.status !== 'Paid'),
      ),
      go('invoices.html', 'All invoices'),
    )
  );
}
export const customers = () =>
  heading(
    'Customers',
    'Find an account to see billing, conversations and next steps.',
    go('saas.html', 'SaaS & Billing', 'wallet2'),
  ) + dataTable();
export const invoices = () =>
  heading(
    'Invoices',
    'Open an invoice to review the balance or print a copy.',
    go('saas.html', 'Billing', 'wallet2'),
  ) +
  panel(
    'Invoice history',
    table(
      'invoices',
      data.invoices
        .filter((r) => !q.status || r.status === q.status)
        .sort((a, b) => b.date.localeCompare(a.date)),
    ),
    go(q.status ? 'invoices.html' : 'invoices.html?status=Past+due', q.status ? 'All invoices' : 'Past due'),
  );
export function invoiceBody(r) {
  const c = record('customers', r.customer);
  return `<div class="w-stack w-print"><div class="w-between"><h2>Nalika · ${esc(r.id)}</h2>${tag(r.status)}</div>
  <div><p>Billed to</p><h3>${link(href('customers', c.id), c.name)}</h3><p>${esc(c.email)}</p></div>
  <div class="w-between"><span>Issued ${date(r.date)}</span><span>Due ${date(r.due)}</span></div>
  <hr><div class="w-between"><span>${esc(r.plan)} plan · 1 month</span><strong>${money(r.amount)}</strong></div>
  <div class="w-between"><b>Balance due</b><strong class="w-number">${money(r.status === 'Paid' ? 0 : r.amount)}</strong></div><p>Sample invoice · USD</p>
  ${tools(go(href('invoices', r.id), 'Print view', 'printer'), r.status === 'Paid' ? '' : button('paid', 'Mark as paid', 'check-lg', r.id, 'w-primary'))}</div>`;
}
export function invoice() {
  const r = q.id ? record('invoices', q.id) : data.invoices[0];
  return !r
    ? missing('invoices', 'invoices')
    : heading(
        'Invoice',
        'Review billing details before printing.',
        tools(
          go('invoices.html', 'All invoices'),
          button('print', 'Print invoice', 'printer', '', 'w-primary'),
        ),
      ) + `<section class="w-panel">${invoiceBody(r)}</section>`;
}
