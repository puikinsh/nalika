import {
  activeExample,
  examplePrefix,
  completed,
  exampleUrl,
  examples,
} from './examples.mjs?v=4.0.0-alpha.23';
import { day, steps, stages } from './model.mjs?v=4.0.0-alpha.23';
import { db, relevant } from './store.mjs?v=4.0.0-alpha.23';
import { periods } from './reports.mjs?v=4.0.0-alpha.23';
import {
  page,
  data,
  main,
  modal,
  refresh,
  params,
  q,
  show,
  form,
  flash,
  record,
  esc,
  icon,
  tools,
  link,
  go,
  button,
  tag,
  activity,
} from './ui.mjs?v=4.0.0-alpha.23';
import * as insight from './insights.mjs?v=4.0.0-alpha.23';
import * as accounts from './relationships.mjs?v=4.0.0-alpha.23';
import * as home from './home.mjs?v=4.0.0-alpha.23';
import { components, markup } from './components.mjs?v=4.0.0-alpha.23';
import { exportRows } from './tables.mjs?v=4.0.0-alpha.23';
import {
  connectTable,
  localizedFilters,
  restoreView,
  saveView,
  tableAction,
  removeView,
  hideFields,
} from './data-grid.mjs?v=4.0.0-alpha.23';

import { team, teamAction, teamSubmit, teamChange } from './team.mjs?v=4.0.0-alpha.23';
import { previewRole, switchRole, can, requireAccess } from './access-model.mjs?v=4.0.0-alpha.23';

import { returnsPage, returnAction, returnSubmit, returnInput } from './returns.mjs?v=4.0.0-alpha.23';
const screens = {
  returns: returnsPage,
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
  team,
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
const writeScopes = {
  paid: 'billing',
  plan: 'billing',
  assign: 'tickets',
  reply: 'tickets',
  ticket: 'tickets',
  follow: 'sales',
  complete: 'sales',
  deal: 'sales',
  'new-task': 'projects',
  task: 'projects',
  order: 'orders',
  stock: 'orders',
  clear: 'admin',
  reset: 'admin',
  invite: 'admin',
};
function restrict(root) {
  const role = previewRole();
  if (role === 'Admin') return;
  for (const node of root.querySelectorAll('[data-action],[data-form],[data-move]')) {
    const scope = node.dataset.move
      ? node.dataset.move === 'tasks'
        ? 'projects'
        : 'sales'
      : writeScopes[node.dataset.action || node.dataset.form];
    if (!scope || can(role, scope, data)) continue;
    if (node.hasAttribute('data-form')) {
      for (const field of node.elements) field.disabled = true;
      if (!node.querySelector('.w-restricted'))
        node.insertAdjacentHTML(
          'beforeend',
          '<small class="w-restricted">Read only in the ' + role + ' preview.</small>',
        );
    } else if (node.dataset.move) {
      node.disabled = true;
      node.closest('[draggable]')?.setAttribute('draggable', 'false');
    } else node.hidden = true;
  }
}
function render() {
  refresh();
  const wasIncomplete = activeExample && main.querySelector('.ex-guide[data-complete="false"]');
  const role = previewRole();
  const banner =
    role === 'Admin'
      ? ''
      : `<div class="w-between w-preview"><div><strong>${role} preview</strong><small>${role === 'Viewer' ? 'Read-only access to workspace records.' : 'Simulated permissions for this tab.'}</small></div>
    <div class="w-tools">${page === 'team' ? '<a href="subscriptions.html">Billing</a><a href="support.html">Support</a>' : '<a href="team.html?tab=roles">Permissions</a><button type="button" class="w-btn" data-action="exit-preview">Exit preview</button>'}</div></div>`;
  main.innerHTML = banner + (activeExample ? exampleGuide(activeExample) : '') + screens[page]();
  restrict(main);
  // On a phone the action may be several screens below the result.
  if (wasIncomplete && main.querySelector('.ex-guide[data-complete="true"]')) {
    const guide = main.querySelector('.ex-guide');
    guide.focus({ preventScroll: true });
    if (guide.getBoundingClientRect().top < 64) guide.scrollIntoView({ block: 'start' });
  }
  document.dispatchEvent(new Event('workspace-change'));
}
function navigate(url) {
  history.pushState(null, '', url);
  render();
}
function run(action) {
  try {
    action();
    if (modal.open) restrict(modal);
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
  if (name === 'exit-preview') {
    switchRole('Admin');
    render();
    return;
  }
  if (name.startsWith('rt-')) return returnAction(name.slice(3), id);
  if (name.startsWith('team-')) return teamAction(name.slice(5), id);
  if (writeScopes[name]) requireAccess(previewRole(), writeScopes[name], db.load().data);
  switch (name) {
    case 'reset-example':
      if (!activeExample) return;
      return show(
        'Reset this example?',
        form(
          'reset-example',
          '<p>Discard changes to this example in this tab? Other examples and workspace records stay as they are.</p>' +
            button('close', 'Cancel'),
          'Reset example',
        ),
      );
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
      return teamAction('invite');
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
  if (type.startsWith('rt-')) return returnSubmit(type.slice(3), f, v, render);
  if (type.startsWith('team-')) return teamSubmit(type.slice(5), id, v, navigate);
  if (writeScopes[type]) requireAccess(previewRole(), writeScopes[type], db.load().data);
  switch (type) {
    case 'reset-example':
      if (!activeExample) return;
      db.reset();
      location.replace(exampleUrl(activeExample));
      return;
    case 'filter':
      return navigate(params({ ...localizedFilters(v), p: '' }));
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
      if (db.load().data.inventory.find((row) => row.id === id)?.stock !== +v.before)
        throw Error('Stock changed. Reload the item before adjusting it.');
      change('inventory', id, { stock: +v.stock, min: +v.min }, 'Adjusted stock');
      break;
    case 'plan':
      change('customers', id, { plan: v.plan, seats: +v.seats }, 'Updated subscription');
      break;
    case 'invite':
      return teamSubmit('invite', id, v, navigate);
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
    if (t.hasAttribute('data-preview-role')) {
      switchRole(t.value);
      render();
      main.querySelector('[data-preview-role]').focus({ preventScroll: true });
      return;
    }
    if (page === 'team') teamChange(t);
    if (t.id === 'w-views' && t.value !== '') navigate(restoreView(t.value));
    if (t.hasAttribute('data-query')) {
      const fields = t.form?.dataset.form === 'filter' ? values(t.form) : { [t.name]: t.value };
      if (t.name === 'status') fields.open = '';
      navigate(params({ ...localizedFilters(fields), p: '' }));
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
let dirty = false,
  staleDialog = false;
document.addEventListener('input', (e) => {
  if (e.target.closest('[data-form]')) dirty = true;
  if (
    e.target.matches(
      '[data-return-search],[data-return-lookup],[data-return-order],[data-return-ticket],[data-return-qty],[name=disposition]',
    )
  )
    run(() => returnInput(e.target));
});
document.addEventListener('workspace-change', () => {
  dirty = false;
});
modal.addEventListener('close', () => {
  dirty = false;
  if (staleDialog && !modal.open) {
    staleDialog = false;
    render();
  }
});
addEventListener('storage', (e) => {
  if (!relevant(e)) return;
  if (e.key?.endsWith('appearance') || !e.key) {
    home.applyLayout();
    if (e.newValue) return;
  }
  if (e.key?.endsWith('recent') || e.key?.endsWith('builder')) return;
  if ((page === 'team' || modal.querySelector('[data-form^=rt-]')) && modal.open) staleDialog = true;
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
addEventListener('pageshow', (e) => {
  if (e.persisted && !modal.open && !dirty) render();
});
connectTable(navigate, render);
home.applyLayout();
render();

// Render a short guide above the real workspace. Other routes still use their normal store.
function exampleGuide(item) {
  const prior = db.read('complete', false);
  const success = (item.key === 'retention' && prior) || completed(item, data, q, activity);
  let progressSaved = true;
  try {
    if (success !== prior) db.save('complete', success);
    progressSaved = !!sessionStorage.getItem(examplePrefix(item.key) + 'start');
  } catch {
    progressSaved = false;
  }
  const cancelled = item.key === 'fulfillment' && record('orders', q.id).status === 'Cancelled';
  const offMetric = item.key === 'retention' && (q.report !== 'revenue' || q.metric !== 'retention');
  const next = examples[examples.indexOf(item) + 1];
  const note = cancelled
    ? 'This order was cancelled. Reset the example to ship it.'
    : success
      ? item.result
      : item.hint;
  const destination = !success
    ? ''
    : next
      ? go(exampleUrl(next), 'Next example', 'arrow-right', true)
      : go('../index.html#examples', 'Workflow gallery', 'grid', true);
  return `<aside class="ex-guide" tabindex="-1" aria-label="Guided example" data-complete="${success}">
    <div><div class="ex-title">${link('../index.html#' + item.key, 'Gallery', 'grid')}${icon('chevron-right')}<b>${esc(item.title)}</b>${success ? tag('Done') : ''}</div>
    <p>${esc(note)}</p>${progressSaved ? '' : '<small>Storage unavailable. Progress lasts until you leave this page.</small>'}</div>
    ${tools(button('reset-example', 'Reset example', 'arrow-counterclockwise'), offMetric ? go(exampleUrl(item), 'Retention', 'bar-chart-line') : '', destination)}</aside>`;
}
