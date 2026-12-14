import { seedReturns } from './return-model.mjs?v=4.0.0-alpha.22';
// All dates represent UTC calendar days. Values are whole US dollars.
export const day = (offset = 0, date = new Date().toISOString().slice(0, 10)) =>
  new Date(Date.parse(date + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
export const people = ['Avery Chen', 'Samira Bond', 'Morgan Blake', 'Jordan Lee'];
export const stages = ['Discovery', 'Qualified', 'Proposal', 'Won', 'Lost'];
export const steps = ['To do', 'In progress', 'Review', 'Done'];
export const plans = { Launch: 49, Team: 149, Scale: 349 };
export const channels = ['Storefront', 'Marketplace', 'Wholesale', 'Retail'];
const companies = [
  'Northline Studio',
  'Beacon Health',
  'Fieldwork Labs',
  'Mosaic Works',
  'Harbor Analytics',
  'Juniper Systems',
  'Slate Logistics',
  'Cedar House',
  'Acorn Collective',
  'Lattice Works',
  'Helio Design',
  'Summit Press',
  'Pixel Garden',
  'Southbank',
  'Arbor Finance',
  'Brightway',
];
const contacts = [
  'Olivia Chen',
  'James Finch',
  'Mira Patel',
  'Lin Grant',
  'Diego Ruiz',
  'Andrea Ito',
  'Nora Hale',
  'Tom Santos',
  'Rin Park',
  'Pat Wilson',
  'Lucy Ng',
  'Marc Bell',
  'Theo Lane',
  'Nina Young',
  'Owen Day',
  'Hana Shah',
];
const products = [
  'Studio monitor',
  'Wireless keyboard',
  'Travel adapter',
  'USB-C dock',
  'Standing desk',
  'Notebook stand',
  'Studio headphones',
  'Desk light',
  'Conference mic',
  'Travel case',
];
const issues = [
  'Invoice total differs from plan',
  'Invitation link expired',
  'Export uses the previous filters',
  'How to switch workspace roles',
  'Missing order receipt',
  'Account settings won’t save',
  'Reschedule a delivery',
  'Increase seat limit',
  'Refund pending',
  'Cannot open shared report',
  'Duplicate charge',
  'New office access',
];
const projects = [
  [
    'Customer portal',
    'Launch a simpler account experience.',
    'Portal navigation audit',
    'Connect profile settings',
    'Test mobile sign-in',
    'Review empty states',
  ],
  [
    'Billing refresh',
    'Make subscription and invoice flows clearer.',
    'Validate invoice print layout',
    'Review plan summaries',
    'Document billing states',
    'Ship payment history',
  ],
  [
    'Team onboarding',
    'Guide a new workspace from signup to setup.',
    'Define workspace roles',
    'Draft the welcome email',
    'Review invite flow',
    'Run onboarding pilot',
  ],
];

export function fixtures(anchor) {
  const ago = (n) => day(-n, anchor);
  const customers = companies.map((name, i) => {
    const plan = Object.keys(plans)[i % 3];
    const seats = [5, 15, 40][i % 3];
    return {
      id: 'CUS-' + (201 + i),
      name,
      contact: contacts[i],
      email:
        contacts[i].split(' ')[0].toLowerCase() + '@' + name.toLowerCase().replaceAll(' ', '') + '.example',
      owner: people[i % 4],
      plan,
      seats,
      used: Math.ceil(seats * (0.4 + (i % 6) * 0.1)),
      start: ago([305, 250, 2, 310, 134, 86, 215, 128, 45, 330, 16, 67, 180, 35, 100, 202][i]),
      end: i === 9 ? ago(8) : i === 15 ? ago(56) : '',
      trial: i === 2,
    };
  });
  const inventory = products.map((name, i) => ({
    name,
    id: 'SKU-' + (101 + i),
    stock: [3, 17, 5, 45, 22, 10, 9, 38, 44, 12][i],
    min: 8,
    price: [299, 80, 40, 120, 680, 119, 189, 78, 259, 59][i],
  }));
  const orders = Array.from({ length: 234 }, (_, i) => {
    const product = inventory[(i * 7 + Math.floor(i / 11)) % 10];
    const quantity = 1 + ((i * 7) % 5);
    return {
      id: 'ORD-' + (4201 - i),
      customer: customers[(i * 3) % 16].id,
      date: ago(Math.floor(i * 0.81)),
      channel: channels[[0, 1, 0, 2, 1, 0, 3][i % 7]],
      status: i % 13 === 10 ? 'Cancelled' : i < 9 ? 'Ready' : i < 16 ? 'Processing' : 'Fulfilled',
      product: product.id,
      quantity,
      total: quantity * product.price,
    };
  });
  const invoices = [];
  for (const [i, c] of customers.entries()) {
    if (c.trial) continue;
    for (let n = (i * 5 + 2) % 30; ago(n) >= c.start; n += 30) {
      if (c.end && ago(n) >= c.end) continue;
      invoices.push({
        id: 'INV-' + (3001 + invoices.length),
        customer: c.id,
        date: ago(n),
        due: ago(n - 14),
        plan: c.plan,
        amount: plans[c.plan],
        status: n < 30 && i % 4 !== 1 ? (n > 14 ? 'Past due' : 'Open') : 'Paid',
      });
    }
  }
  const tickets = Array.from({ length: 44 }, (_, j) => {
    const i = [5, 0, 1, 2, 3, 4][j] ?? j;
    return {
      id: 'TKT-' + (701 + i),
      subject: issues[i % 12],
      customer: customers[i === 5 ? 6 : i % 16].id,
      date: ago(j < 7 ? j : Math.floor(j * 4.3)),
      priority: ['Urgent', 'Urgent', 'High', 'High', 'Normal', 'Normal', 'Low'][j % 7],
      status: j < 6 ? ['Open', 'Open', 'In progress', 'Open', 'Waiting', 'Waiting'][j] : 'Resolved',
      owner: j === 0 || j === 3 ? 'Unassigned' : people[j % 4],
      messages: [],
    };
  });
  const deals = [
    'Workflow pilot',
    'New locations',
    'Team rollout',
    'Reporting add-on',
    'Studio expansion',
    'Platform migration',
    'Services renewal',
    'Agency onboarding',
    'Workspace upgrade',
    'Network trial',
    'Operations suite',
    'Enterprise pilot',
  ].map((name, i) => ({
    name,
    id: 'DL-' + (101 + i),
    customer: customers[[2, 7, 1, 4, 0, 5, 3, 8, 9, 10, 6, 11][i]].id,
    owner: people[(i + 2) % 4],
    amount: [8400, 9100, 18750, 6300, 12400, 25600, 21800, 5400, 6200, 14300, 19400, 9800][i],
    date: ago(3 * i - 18),
    stage: stages[[0, 0, 1, 1, 2, 2, 3, 3, 4, 0, 1, 4][i]],
  }));
  const followups = [
    'Confirm renewal terms',
    'Discuss the reporting pilot',
    'Check launch progress',
    'Share a revised quote',
  ].map((name, i) => ({
    id: 'FU-' + (101 + i),
    customer: customers[[6, 4, 2, 0][i]].id,
    date: ago(3 - i * 2),
    name,
    owner: people[i],
    done: false,
  }));
  const tasks = projects.flatMap(([project, , ...names], i) =>
    names.map((name, k) => ({
      id: 'TSK-' + (401 + i * 4 + k),
      name,
      project: 'PRJ-' + (101 + i),
      date: ago(-k * 3 - i),
      owner: people[(i + k) % 4],
      status: steps[[0, 2, 1, 3, 2, 3, 3, 1, 2, 0, 1, 2][i * 4 + k]],
    })),
  );
  const data = {
    customers,
    orders,
    inventory,
    invoices,
    tickets,
    deals,
    followups,
    tasks,
    projects: projects.map(([name, description], i) => ({ id: 'PRJ-' + (101 + i), name, description })),
    team: people.map((name, i) => ({
      id: 'USR-' + i,
      name,
      role: ['Admin', 'Billing', 'Support', 'Member'][i],
      status: 'Active',
    })),
  };
  seedReturns(data, anchor);
  return data;
}

export const routes = {
  orders: 'order-detail',
  returns: 'returns',
  inventory: 'inventory',
  invoices: 'invoice',
  customers: 'customer-profile',
  tickets: 'ticket',
  deals: 'deals',
  followups: 'follow-ups',
  tasks: 'task',
  projects: 'project-details',
  team: 'team',
  access: 'team',
};
export const href = (kind, id) => routes[kind] + '.html?id=' + encodeURIComponent(id);
export function queue(data, flags = {}, today = day(), now = Date.now()) {
  const items = [];
  const add = (kind, item, title, detail) => {
    const flag = flags[item.id] || {};
    items.push({
      kind,
      id: item.id,
      title,
      detail,
      read: !!flag.read,
      later: (flag.until || 0) > now,
      until: flag.until,
    });
  };
  for (const t of data.tickets)
    if (t.priority === 'Urgent' && t.status !== 'Resolved' && t.owner === 'Unassigned')
      add('tickets', t, t.subject, 'Urgent · No assignee');
  for (const t of data.followups)
    if (!t.done && t.date < today) add('followups', t, t.name, 'Overdue · ' + t.date);
  for (const p of data.inventory)
    if (p.stock < p.min) add('inventory', p, p.name, p.stock + ' left · Minimum ' + p.min);
  return items;
}
