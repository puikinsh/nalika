import { day, steps, stages } from './model.mjs';
import { db, relevant } from './store.mjs';
import { periods } from './reports.mjs';
import { page, data, main, modal, refresh, params, show, form, flash, record, esc } from './ui.mjs';
import * as insight from './insights.mjs?v=4.0.0-alpha.18';
import * as accounts from './relationships.mjs?v=4.0.0-alpha.18';
import * as home from './home.mjs?v=4.0.0-alpha.18';
import { components, markup } from './components.mjs?v=4.0.0-alpha.18';
import { exportRows } from './tables.mjs?v=4.0.0-alpha.18';
import { connectTable, restoreView, saveView, tableAction, removeView, hideFields } from './data-grid.mjs?v=4.0.0-alpha.18';

const screens = {
  'workspace-home': home.home,
  'action-inbox': home.actions,
  'activity-center': home.historyPage,
  'workspace-settings': home.settings,
  appearance: home.appearance,
  components,
  starter: home.starter,
  reports: insight.reportPage,
  commerce: insight.commerce,
  orders: insight.orders,
  'order-detail': insight.orderPage,
  inventory: insight.inventory,
  saas: insight.billing,
  customers: insight.customers,
  invoices: insight.invoices,
  invoice: insight.invoice,
  subscriptions: accounts.subscriptions,
  team: accounts.team,
  'customer-profile': accounts.profile,
  crm: accounts.crm,
  deals: accounts.dealPage,
  contacts: accounts.contacts,
  'follow-ups': accounts.followups,
  support: accounts.support,
  ticket: accounts.ticket,
  'index-2': accounts.projects,
  projects: accounts.projects,
  'project-details': accounts.project,
  'kanban-board': accounts.kanban,
  calendar: accounts.calendar,
  task: accounts.task,
};
function render() {
  refresh();
  main.innerHTML = screens[page]();
  document.dispatchEvent(new Event('workspace-change'));
}
function navigate(url) {
  history.pushState(null, '', url);
  render();
}
function run(action) {
  try {
    action();
  } catch (e) {
    const text = e.name === 'QuotaExceededError' ? 'Storage is full. Your change was not saved.' : e.message;
    if (modal.open) {
      modal.querySelector('[role=alert]')?.remove();
      modal.insertAdjacentHTML('beforeend', `<p role="alert">${esc(text)}</p>`);
    } else flash(text);
  }
}
function done(message = 'Changes saved') {
  modal.close();
  render();
  flash(message);
}
const change = (kind, id, fields, title, create) => db.change(kind, id, fields, title, create);
const uid = (prefix) => prefix + '-' + crypto.randomUUID().slice(0, 8).toUpperCase();
const values = (f) => Object.fromEntries(new FormData(f));
function action(name, id) {
  switch (name) {
    case 'close':
      return modal.close();
    case 'invoice':
      return show('Invoice details', insight.invoiceBody(record('invoices', id)));
    case 'paid':
      change('invoices', id, { status: 'Paid' }, 'Marked invoice as paid');
      return done();
    case 'print':
      return print();
    case 'plan':
      return show('Edit subscription', accounts.planForm(record('customers', id)));
    case 'invite':
      return show('Invite teammate', accounts.inviteForm());
    case 'assign':
      return show('Assign ' + id, accounts.assignForm(record('tickets', id)));
    case 'follow':
      return show('New follow-up', accounts.followForm(id));
    case 'complete': {
      const completed = !record('followups', id).done;
      change('followups', id, { done: completed }, completed ? 'Completed follow-up' : 'Reopened follow-up');
      return done();
    }
    case 'new-task':
      return show('Add task', accounts.taskForm({ project: id }));
    case 'export-report':
      return insight.exportReport();
    case 'export-orders':
      return exportRows('orders', insight.matchingOrders(), 'orders');
    case 'clear':
      return show(
        'Clear activity?',
        form(
          'clear',
          '<p>Hide all previous activity in this browser. Records stay unchanged.</p>',
          'Clear history',
        ),
      );
    case 'reset':
      return show(
        'Reset this demo?',
        form(
          'reset',
          '<p>Discard all workspace edits, saved views and preferences in this browser. This cannot be undone.</p>',
          'Reset workspace',
        ),
      );
    case 'read':
    case 'snooze': {
      const flags = db.read('flags', {}),
        prior = flags[id] || {};
      flags[id] =
        name === 'read'
          ? { ...prior, read: !prior.read }
          : { ...prior, until: prior.until > Date.now() ? 0 : Date.now() + 3600000 };
      db.save('flags', flags);
      return done();
    }
    case 'markup':
      return markup(id);
    case 'sample-dialog':
      return show('Example dialog', '<p>Press Escape or choose Close.</p>');
    case 'notify':
      return flash('Example notification');
    case 'copy': {
      const area = modal.querySelector('textarea');
      area.select();
      if (!navigator.clipboard) return flash('Copy the selected HTML.');
      return navigator.clipboard
        .writeText(area.value)
        .then(() => {
          modal.close();
          flash('HTML copied');
        })
        .catch(() => area.select());
    }
    default:
      return tableAction(name);
  }
}
function submit(f) {
  const v = values(f),
    { id, form: type } = f.dataset;
  for (const key of ['name', 'body', 'email'])
    if (type !== 'filter' && key in v) {
      if (!v[key].trim()) throw Error('Enter a non-empty value.');
      v[key] = v[key].trim();
    }
  switch (type) {
    case 'filter':
      return navigate(params({ ...v, p: '' }));
    case 'dates':
      if (!periods(v.from, v.to)) throw Error('Choose a valid start date on or before the end date.');
      return navigate(params({ from: v.from, to: v.to, period: 'current' }));
    case 'columns':
      modal.close();
      return navigate(params({ hide: hideFields(v) }));
    case 'save-view':
      saveView(v.name);
      return done('View saved');
    case 'delete-view':
      removeView(v.view);
      return done('View removed');
    case 'appearance':
      db.save('appearance', v);
      document.dispatchEvent(new Event('nalika:preferences'));
      home.applyLayout();
      break;
    case 'reset':
      db.reset();
      location.replace('workspace-home.html');
      return;
    case 'clear':
      db.save('cleared', Date.now());
      break;
    case 'example':
      return flash('Email format is valid.');
    case 'order': {
      const r = db.load().data.orders.find((t) => t.id === id);
      if (!r || !['Processing', 'Ready'].includes(r.status))
        throw Error('Order changed. Reload to review its status.');
      change('orders', id, { status: v.status }, 'Updated fulfillment');
      break;
    }
    case 'stock':
      change('inventory', id, { stock: +v.stock, min: +v.min }, 'Adjusted stock');
      break;
    case 'plan':
      change('customers', id, { plan: v.plan, seats: +v.seats }, 'Updated subscription');
      break;
    case 'invite':
      if (data.team.some((t) => t.name.toLowerCase() === v.email.toLowerCase()))
        throw Error('Already invited.');
      change(
        'team',
        uid('USR'),
        { name: v.email, role: v.role, status: 'Invited' },
        'Created sample invitation',
        true,
      );
      break;
    case 'assign':
      change('tickets', id, { owner: v.owner }, 'Assigned ticket');
      break;
    case 'ticket':
      change('tickets', id, v, 'Updated ticket');
      break;
    case 'reply':
      change('tickets', id, { message: { date: day(), body: v.body } }, 'Added ticket reply');
      break;
    case 'follow':
      change('followups', uid('FU'), { ...v, done: false }, 'Scheduled follow-up', true);
      break;
    case 'deal':
      change('deals', id, { ...v, amount: +v.amount }, 'Updated deal');
      break;
    case 'task':
      change('tasks', id || uid('TSK'), v, id ? 'Updated task' : 'Created task', !id);
      break;
    default:
      throw Error('Unknown action');
  }
  done();
}
function move(kind, id, value) {
  if (kind === 'deals' && stages.includes(value)) change('deals', id, { stage: value }, 'Moved deal');
  else if (kind === 'tasks' && steps.includes(value)) change('tasks', id, { status: value }, 'Moved task');
  else return;
  done();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (b) run(() => action(b.dataset.action, b.dataset.id));
});
document.addEventListener('submit', (e) => {
  if (!e.target.dataset.form) return;
  e.preventDefault();
  run(() => submit(e.target));
});
document.addEventListener('change', (e) =>
  run(() => {
    const t = e.target;
    if (t.id === 'w-views' && t.value !== '') navigate(restoreView(t.value));
    if (t.hasAttribute('data-query')) {
      const fields = t.form?.dataset.form === 'filter' ? values(t.form) : { [t.name]: t.value };
      if (t.name === 'status') fields.open = '';
      navigate(params({ ...fields, p: '' }));
    }
    if (t.dataset.move) move(t.dataset.move, t.dataset.id, t.value);
    if (t.form?.dataset.form === 'dates') {
      if (t.name === 'preset') {
        if (t.value) navigate(params({ from: day(1 - Number(t.value)), to: day(), period: 'current' }));
      } else t.form.elements.preset.value = '';
    }
  }),
);
let dragged;
main.addEventListener('dragstart', (e) => {
  const card = e.target.closest('[data-record]');
  if (!card) return;
  dragged = card.dataset.record;
  e.dataTransfer.setData('text/plain', dragged);
});
main.addEventListener('dragover', (e) => {
  if (dragged && e.target.closest('[data-lane]')) e.preventDefault();
});
main.addEventListener('dragend', () => {
  dragged = null;
});
main.addEventListener('drop', (e) => {
  const lane = e.target.closest('[data-lane]');
  if (!dragged || !lane) return;
  e.preventDefault();
  run(() => move(lane.dataset.kind, dragged, lane.dataset.lane));
  dragged = null;
});
addEventListener('popstate', () => {
  modal.close();
  render();
});
let dirty = false;
document.addEventListener('input', (e) => {
  if (e.target.closest('[data-form]')) dirty = true;
});
document.addEventListener('workspace-change', () => {
  dirty = false;
});
modal.addEventListener('close', () => {
  dirty = false;
});
addEventListener('storage', (e) => {
  if (!relevant(e)) return;
  if (e.key?.endsWith('appearance') || !e.key) {
    home.applyLayout();
    if (e.newValue) return;
  }
  if (e.key?.endsWith('recent') || e.key?.endsWith('builder')) return;
  if (page === 'reports') {
    const draft = values(main.querySelector('form'));
    render();
    for (const [key, val] of Object.entries(draft)) main.querySelector('form').elements[key].value = val;
  } else if (dirty || modal.open) flash('Another tab changed the demo. Your draft is still here.');
  else render();
});
if (['action-inbox', 'workspace-home'].includes(page))
  setInterval(() => {
    if (!modal.open) render();
  }, 30000);
connectTable(navigate, render);
home.applyLayout();
render();
