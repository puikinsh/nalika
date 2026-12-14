// Static entry links, gallery progress and workspace isolation use the same four routes.
export const examples = [
  {
    key: 'fulfillment',
    title: 'Order fulfillment',
    task: 'Ship a studio monitor to Northline Studio.',
    hint: 'Choose Fulfilled and update order ORD-4201.',
    result: 'Order ORD-4201 is fulfilled. The monitor is now eligible for a return.',
    icon: 'box-seam',
    route: 'order-detail.html?id=ORD-4201',
    source: 'insights.mjs',
  },
  {
    key: 'follow-up',
    title: 'Customer follow-up',
    task: 'Schedule a check-in with Slate Logistics.',
    hint: 'Review the next step, owner and due date, then create the follow-up.',
    result: 'The new follow-up appears on the Slate Logistics profile.',
    icon: 'person-check',
    route: 'customer-profile.html?id=CUS-207',
    source: 'relationships.mjs',
  },
  {
    key: 'triage',
    title: 'Support triage',
    task: 'Assign an export issue and start work on it.',
    hint: 'Choose an assignee, set the status to In progress and save changes.',
    result: 'Ticket TKT-703 has an owner and is now in progress.',
    icon: 'headset',
    route: 'ticket.html?id=TKT-703',
    source: 'relationships.mjs',
  },
  {
    key: 'retention',
    title: 'Retention analysis',
    task: 'Compare retained accounts across two periods.',
    hint: 'Select Previous period under Retention to see which accounts stayed.',
    result: 'You reviewed the previous cohort. Export CSV follows the selected period.',
    icon: 'bar-chart-line',
    route: 'reports.html?report=revenue&metric=retention',
    source: 'reports.mjs',
  },
];
export const exampleUrl = ({ route, key }) => route + '&example=' + key;
export const examplePrefix = (key) => 'nalika.examples.v1.' + key + '.';

export function findExample(page, params) {
  const item = examples.find((e) => e.key === params.get('example'));
  if (!item) return;
  const [path, query] = item.route.split('?');
  const id = new URLSearchParams(query).get('id');
  if (path === page + '.html' && (!id || (params.getAll('id').length === 1 && id === params.get('id'))))
    return item;
}

export const activeExample =
  typeof document === 'undefined'
    ? undefined
    : findExample(document.body?.dataset.workspace, new URLSearchParams(location.search));

export function completed(item, data, query, activity) {
  switch (item.key) {
    case 'fulfillment':
      return data.orders.some((row) => row.id === 'ORD-4201' && row.status === 'Fulfilled');
    case 'follow-up':
      return data.followups.some(
        (row) =>
          row.customer === 'CUS-207' &&
          activity.some(
            (e) => e.kind === 'followups' && e.id === row.id && e.title === 'Scheduled follow-up',
          ),
      );
    case 'triage':
      return data.tickets.some(
        (row) => row.id === 'TKT-703' && row.owner !== 'Unassigned' && row.status === 'In progress',
      );
    case 'retention':
      return query.report === 'revenue' && query.metric === 'retention' && query.period === 'previous';
  }
}
