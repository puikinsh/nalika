import { day } from './model.mjs?v=4.0.0-alpha.20';

export const reports = {
  fulfillment: ['Orders placed', 'Ready to ship', 'Fulfilled', 'Cancelled'],
  revenue: ['Invoiced', 'Paid', 'Retention', 'Churned'],
  returns: ['Returns requested', 'Units restocked', 'Units written off', 'Credits issued'],
  support: ['Opened', 'Unresolved', 'Urgent', 'Resolved'],
};
const ids = {
  fulfillment: ['orders', 'ready', 'fulfilled', 'cancelled'],
  revenue: ['invoiced', 'paid', 'retention', 'churned'],
  returns: ['requested', 'restocked', 'writtenOff', 'issued'],
  support: ['opened', 'unresolved', 'urgent', 'resolved'],
};
export const validDate = (s) =>
  /^20\d{2}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && day(0, s) === s;
export function periods(from, to) {
  if (!validDate(from) || !validDate(to) || from > to) return null;
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  return { current: { from, to }, previous: { from: day(-days, from), to: day(-1, from) }, days };
}
export function analyze(data, report, range) {
  const within = (d) => d >= range.from && d <= range.to;
  const metric = (kind, rows, description, unit = 'count', value = rows.length) => ({
    kind,
    rows,
    description,
    unit,
    value,
  });
  const filtered = (kind, rows, test, description) => metric(kind, rows.filter(test), description);
  let series;
  if (report === 'revenue') {
    const invoices = data.invoices.filter((r) => within(r.date));
    const dollars = (rows, text) =>
      metric(
        'invoices',
        rows,
        text,
        'money',
        rows.reduce((s, r) => s + r.amount, 0),
      );
    const cohort = data.customers.filter(
      (c) => !c.trial && c.start < range.from && (!c.end || c.end >= range.from),
    );
    const retained = cohort.filter((c) => !c.end || c.end > range.to);
    series = [
      dollars(invoices, 'Face value of invoices issued during the period.'),
      dollars(
        invoices.filter((r) => r.status === 'Paid'),
        'Invoices issued during the period that are now paid.',
      ),
      metric(
        'customers',
        retained,
        `${retained.length} of ${cohort.length} paid accounts active just before the start remained active at the end.`,
        'percent',
        cohort.length ? (100 * retained.length) / cohort.length : null,
      ),
      filtered(
        'customers',
        data.customers,
        (c) => !c.trial && within(c.end),
        'Paid accounts with an end date in this period.',
      ),
    ];
  } else if (report === 'returns') {
    const rows = data.returns || [];
    const total = (key, date, text) => {
      const matches = rows.filter((r) => r[key] > 0 && within(r[date]));
      return metric(
        'returns',
        matches,
        text,
        key === 'issued' ? 'money' : 'units',
        matches.reduce((n, r) => n + r[key], 0),
      );
    };
    series = [
      filtered(
        'returns',
        rows,
        (r) => within(r.opened),
        'Cases opened in this period, including later declines.',
      ),
      total('restocked', 'received', 'Resalable units received and added to stock during this period.'),
      total(
        'writtenOff',
        'received',
        'Units received without adding to available inventory during this period.',
      ),
      total(
        'issued',
        'credited',
        'Account credits dated in this period. These do not change subscription invoices.',
      ),
    ];
  } else if (report === 'support') {
    const rows = data.tickets.filter((r) => within(r.date));
    series = [
      metric('tickets', rows, 'All tickets opened during the period.'),
      filtered(
        'tickets',
        rows,
        (r) => r.status !== 'Resolved',
        'Tickets opened in this period that still need attention.',
      ),
      filtered(
        'tickets',
        rows,
        (r) => r.priority === 'Urgent',
        'All tickets marked urgent opened during this period.',
      ),
      filtered(
        'tickets',
        rows,
        (r) => r.status === 'Resolved',
        'Tickets opened during the period that are now resolved.',
      ),
    ];
  } else {
    const rows = data.orders.filter((r) => within(r.date));
    series = [
      metric('orders', rows, 'All orders placed in the period, including cancellations.'),
      ...['Ready', 'Fulfilled', 'Cancelled'].map((status) =>
        filtered(
          'orders',
          rows,
          (r) => r.status === status,
          `Orders placed in the period with a current status of “${status}”.`,
        ),
      ),
    ];
  }
  return series.map((item, i) => ({ ...item, id: ids[report][i], label: reports[report][i] }));
}
export function compare(data, query, today = day()) {
  const report = Object.hasOwn(reports, query.report) ? query.report : 'fulfillment';
  const ranges = periods(query.from, query.to) || periods(day(-29, today), today);
  const current = analyze(data, report, ranges.current),
    previous = analyze(data, report, ranges.previous);
  const index = Math.max(
    0,
    current.findIndex((m) => m.id === query.metric),
  );
  const period = query.period === 'previous' ? 'previous' : 'current';
  return {
    current,
    previous,
    ranges,
    report,
    index,
    period,
    selected: (period === 'current' ? current : previous)[index],
  };
}
export function csv(headers, rows) {
  function quote(v) {
    const s = String(v ?? '');
    return (
      '"' + (/^[\s]*[=@+\-]/.test(s) && typeof v !== 'number' ? "'" : '') + s.replaceAll('"', '""') + '"'
    );
  }
  return [headers, ...rows].map((row) => row.map(quote).join(',')).join('\r\n') + '\r\n';
}
