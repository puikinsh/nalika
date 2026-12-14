import { activeExample, completed } from './examples.mjs?v=4.0.0-alpha.23';
import { day, href, people, stages, plans, steps } from './model.mjs?v=4.0.0-alpha.23';
import {
  data,
  activity,
  q,
  page,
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
  select,
  dateField,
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
  customerLink,
  customer,
  options,
  filtered,
} from './ui.mjs?v=4.0.0-alpha.23';
import { dataTable } from './data-grid.mjs?v=4.0.0-alpha.23';
import { table } from './tables.mjs?v=4.0.0-alpha.23';

import { assignees } from './access-model.mjs?v=4.0.0-alpha.23';
import { ticketOrders, customerCredits } from './returns.mjs?v=4.0.0-alpha.23';
function owners(current, allowUnassigned = false) {
  const active = assignees(data);
  if (allowUnassigned) active.unshift('Unassigned');
  if (current && !active.includes(current)) active.push([current, current + ' (inactive)']);
  return active;
}
const showTicket = (t) =>
  `<div class="w-row"><div>${link(href('tickets', t.id), t.subject)}<small>${t.id} · ${esc(t.owner)}</small></div>${tools(tag(t.status), button('assign', 'Assign', 'person-plus', t.id))}</div>`;
const showFollow = (t) =>
  `<div class="w-row"><div><b>${esc(t.name)}</b><small>${customerLink(t.customer)} · ${esc(t.owner)} · ${date(t.date)}</small></div>${tools(tag(t.done ? 'Done' : t.date < day() ? 'Overdue' : 'Due'), button('complete', t.done ? 'Reopen' : 'Complete', 'check2', t.id))}</div>`;
const newFollow = (id) => button('follow', 'New follow-up', 'plus-lg', id, 'w-primary');
const profileLink = (c) => go(href('customers', c.id), c.name, 'person');
export function profile() {
  const c = customer(q.id || 'CUS-207');
  if (!c) return missing('customers', 'customers');
  const rows = (kind) => data[kind].filter((r) => r.customer === c.id);
  const guided = activeExample?.key === 'follow-up';
  const followups = rows('followups');
  const draft = guided && !completed(activeExample, data, q, activity);
  const due = rows('invoices').filter((r) => r.status !== 'Paid');
  return (
    heading(
      c.name,
      c.id + ' · ' + c.contact + ' · ' + c.email,
      tools(go('customers.html', 'Customers', 'people'), draft ? '' : newFollow(c.id)),
    ) +
    stats([
      ['Subscription', c.plan, 'layers', state(c) + ' · ' + c.used + ' of ' + c.seats + ' seats'],
      ['Outstanding', money(sum(due, 'amount')), 'receipt', due.length + ' unpaid invoices'],
      [
        'Open tickets',
        rows('tickets').filter((t) => t.status !== 'Resolved').length,
        'headset',
        'Support desk',
        'support.html?search=' + encodeURIComponent(c.name),
      ],
      [
        'Next steps',
        rows('followups').filter((t) => !t.done).length,
        'calendar2-check',
        'Account owner · ' + c.owner,
      ],
    ]) +
    (guided
      ? panel('CRM follow-ups', (draft ? followForm(c.id, true) : '') + followups.map(showFollow).join(''))
      : '') +
    customerCredits(c) +
    grid([
      panel(
        'Billing',
        rows('invoices')
          .map(
            (r) =>
              `<div class="w-row"><div>${button('invoice', r.id, 'receipt', r.id)}<small>${date(r.date)}</small></div>${tools(tag(r.status), '<strong>' + money(r.amount) + '</strong>')}</div>`,
          )
          .join('') || empty('No invoices yet.'),
        button('plan', 'Edit plan', 'pencil', c.id),
      ),
      `<div class="w-stack">${panel('Support tickets', rows('tickets').map(showTicket).join('') || empty('No tickets.'))}${guided ? '' : panel('CRM follow-ups', followups.map(showFollow).join('') || empty('No follow-ups scheduled.'))}${panel('Opportunities', table('deals', rows('deals'), ['name', 'stage', 'amount']))}</div>`,
    ]) +
    panel('Orders', table('orders', rows('orders'), ['id', 'date', 'channel', 'status', 'total']))
  );
}
export function subscriptions() {
  return (
    heading('Subscriptions', 'Manage plan rates and seat allowances.', go('saas.html', 'SaaS & Billing')) +
    panel(
      'Accounts',
      data.customers
        .map(
          (c) =>
            `<div class="w-row"><div>${customerLink(c.id)}<small>${esc(c.plan)} · ${money(plans[c.plan])}/month · ${c.used}/${c.seats} seats</small></div>${tools(tag(state(c)), button('plan', 'Edit plan', 'pencil', c.id))}</div>`,
        )
        .join(''),
    )
  );
}
export const planForm = (c) =>
  form(
    'plan',
    select(
      'Plan',
      'plan',
      Object.entries(plans).map(([name, value]) => [name, name + ' · ' + money(value) + '/month']),
      c.plan,
    ) +
      field(
        'Seats · ' + c.used + ' currently used',
        'seats',
        c.seats,
        'number',
        `required min="${c.used}" max="9999"`,
      ) +
      '<p>Changes apply to this demo account. Existing invoice amounts stay the same.</p>',
    'Save plan',
    c.id,
  );
export const assignForm = (t) =>
  form('assign', select('Assignee', 'owner', owners(t.owner, true), t.owner), 'Save assignment', t.id);
export const followForm = (id, guided = false) =>
  form(
    'follow',
    (guided
      ? `<input type="hidden" name="customer" value="${esc(id)}">`
      : select(
          'Account',
          'customer',
          data.customers.map((c) => [c.id, c.name]),
          id,
        )) +
      field(
        'Next step',
        'name',
        guided ? NalikaLocale.t('Confirm the desk light return') : '',
        'text',
        'required maxlength="120"',
      ) +
      select('Owner', 'owner', owners(), customer(id)?.owner) +
      dateField('Due date', 'date', day(1)),
    'Create follow-up',
    '',
    guided ? 'w-filter ex-form' : 'w-form',
  );
export function followups() {
  const rows = data.followups.filter(
    (r) => (!q.id || r.id === q.id) && (!q.due || (!r.done && r.date <= day())),
  );
  return (
    heading('Follow-ups', 'Keep track of next steps across your accounts.', newFollow('')) +
    panel(
      'Next steps',
      rows.map(showFollow).join('') || empty(),
      go(q.id || q.due ? 'follow-ups.html' : 'follow-ups.html?due=1', q.id || q.due ? 'Show all' : 'Due now'),
    )
  );
}
export function contacts() {
  return (
    heading(
      'Contacts',
      'Open a company to review its full history.',
      go('crm.html', 'CRM pipeline', 'funnel'),
    ) +
    panel(
      'Account contacts',
      data.customers
        .map(
          (c) =>
            `<div class="w-row"><div><b>${esc(c.contact)}</b> · ${customerLink(c.id)}<small>${esc(c.email)} · ${esc(c.owner)}</small></div>${newFollow(c.id)}</div>`,
        )
        .join(''),
    )
  );
}
export function support() {
  const open = data.tickets.filter((t) => t.status !== 'Resolved');
  return (
    heading(
      'Support desk',
      'Triage tickets, manage assignments and follow customer conversations.',
      tools(
        go('returns.html', 'Returns', 'arrow-return-left'),
        go('reports.html?report=support', 'Reports', 'bar-chart'),
        go('index-2.html', 'Project workspace', 'kanban'),
      ),
    ) +
    stats([
      ['Unresolved', open.length, 'inboxes', 'View open queue', 'support.html?open=1'],
      [
        'Unassigned',
        open.filter((t) => t.owner === 'Unassigned').length,
        'person-plus',
        'Find unassigned work',
        'support.html?open=1&owner=Unassigned',
      ],
      [
        'Urgent',
        open.filter((t) => t.priority === 'Urgent').length,
        'exclamation-triangle',
        'View urgent tickets',
        'support.html?open=1&priority=Urgent',
      ],
      [
        'Resolved',
        data.tickets.length - open.length,
        'check2-circle',
        'View resolved tickets',
        'support.html?status=Resolved',
      ],
    ]) +
    dataTable()
  );
}
export function ticket() {
  const t = q.id ? record('tickets', q.id) : data.tickets[0];
  if (!t) return missing('support', 'support');
  const c = customer(t.customer);
  return (
    heading(
      t.subject,
      t.id + ' · Opened ' + date(t.date),
      tools(go('support.html', 'Support desk', 'arrow-left'), profileLink(c)),
    ) +
    (activeExample ? '' : ticketOrders(t)) +
    grid(
      [
        panel(
          'Conversation',
          `<article class="w-note"><strong>${esc(c.contact)}</strong><p>${t.request ? esc(t.request) : esc(t.subject) + '. Could you help us check this for ' + esc(c.name) + '?'}</p></article>` +
            t.messages
              .map(
                (m) =>
                  `<article class="w-note"><strong>You · ${date(m.date)}</strong><p translate="no" dir="auto">${esc(m.body)}</p></article>`,
              )
              .join('') +
            form(
              'reply',
              '<label>Reply<textarea name="body" rows="4" required maxlength="2000" placeholder="Write a sample reply…"></textarea></label><small>Stored locally. No email will be sent.</small>',
              'Add reply',
              t.id,
            ),
        ),
        panel(
          'Ticket details',
          form(
            'ticket',
            select('Status', 'status', ['Open', 'In progress', 'Waiting', 'Resolved'], t.status) +
              select('Priority', 'priority', ['Urgent', 'High', 'Normal', 'Low'], t.priority) +
              select('Assignee', 'owner', owners(t.owner, true), t.owner),
            'Save changes',
            t.id,
          ),
          tag(t.status),
        ),
      ],
      activeExample ? 'w-wide ex-triage' : 'w-wide',
    ) +
    (activeExample ? ticketOrders(t) : '')
  );
}
function board(kind, rows, key, lanes) {
  return `<div class="w-board" style="--lanes:${lanes.length}">${lanes
    .map((lane) => {
      const group = rows.filter((r) => r[key] === lane);
      return `<section data-lane="${lane}" data-kind="${kind}"><div class="w-between"><h2>${lane}</h2><small>${group.length}${kind === 'deals' ? ' · ' + money(sum(group, 'amount')) : ''}</small></div>${
        group
          .map(
            (r) => `<article draggable="true" data-record="${esc(r.id)}">
      ${link(href(kind, r.id), r.name)}<small>${kind === 'deals' ? esc(customer(r.customer).name) : esc(record('projects', r.project).name)}</small>
      <div class="w-between"><b>${kind === 'deals' ? money(r.amount) : esc(r.id)}</b><small>${NalikaLocale.date(r.date, 'short')}</small></div>
      <small>${esc(r.owner)}</small><select aria-label="Move ${esc(r.name)}" data-move="${kind}" data-id="${esc(r.id)}">${options(lanes, lane)}</select></article>`,
          )
          .join('') || empty('No records')
      }</section>`;
    })
    .join('')}</div>`;
}
export function crm() {
  const open = data.deals.filter((r) => !['Won', 'Lost'].includes(r.stage)),
    won = data.deals.filter((r) => r.stage === 'Won');
  const weighted = open.reduce((s, r) => s + r.amount * [0.2, 0.5, 0.8][stages.indexOf(r.stage)], 0);
  const rows = data.deals.filter(
    (r) =>
      (!q.owner || r.owner === q.owner) &&
      (!q.stage || r.stage === q.stage) &&
      filtered(
        [{ ...r, ...{ company: customer(r.customer).name, contact: customer(r.customer).contact } }],
        q.search,
      ).length,
  );
  return (
    heading(
      'CRM & Sales',
      'Review opportunities, move deals through the pipeline, and track next steps.',
      tools(
        go('contacts.html', 'Contacts', 'people'),
        go('follow-ups.html', 'Follow-ups', 'calendar-check', true),
      ),
    ) +
    stats([
      ['Open pipeline', money(sum(open, 'amount')), 'funnel', open.length + ' open deals'],
      ['Weighted pipeline', money(weighted), 'bar-chart', 'Discovery 20% · Qualified 50% · Proposal 80%'],
      ['Won deal value', money(sum(won, 'amount')), 'trophy', won.length + ' won deals'],
      [
        'Follow-ups due',
        data.followups.filter((t) => !t.done && t.date <= day()).length,
        'calendar2-check',
        'Open due queue',
        'follow-ups.html?due=1',
      ],
    ]) +
    panel(
      'Deal pipeline',
      form(
        'filter',
        field('Search deals', 'search', q.search, 'search', 'placeholder="Deal, contact or company"') +
          select(
            'Owner',
            'owner',
            [
              ['', 'All owners'],
              ...new Set([...people, ...assignees(data), ...data.deals.map((d) => d.owner)]),
            ],
            q.owner,
            'data-query',
          ) +
          select('Stage', 'stage', [['', 'All stages'], ...stages], q.stage, 'data-query') +
          link('crm.html', 'Clear filters'),
        'Search',
        '',
        'w-filter',
      ),
      tools(
        go(params({ list: '' }), 'Board', 'kanban', !q.list),
        go(params({ list: 1 }), 'List', 'list-ul', !!q.list),
      ),
      rows.length + ' matching deals',
    ) +
    (q.list
      ? panel('Deals', table('deals', rows))
      : '<p>Drag a deal to a stage or use its Stage control.</p>' + board('deals', rows, 'stage', stages))
  );
}
export function dealPage() {
  const r = q.id ? record('deals', q.id) : data.deals[0];
  return !r
    ? missing('crm', 'CRM')
    : heading(
        r.name,
        money(r.amount) + ' · ' + customer(r.customer).name,
        tools(go('crm.html', 'Pipeline'), profileLink(customer(r.customer)), newFollow(r.customer)),
      ) +
        panel(
          'Deal details',
          form(
            'deal',
            select('Stage', 'stage', stages, r.stage) +
              select('Owner', 'owner', owners(r.owner), r.owner) +
              dateField('Close date', 'date', r.date) +
              field('Deal value (USD)', 'amount', r.amount, 'number', 'min="1" max="9999999" required'),
            'Save deal',
            r.id,
            'w-filter',
          ),
          tag(r.stage),
        );
}
const taskButton = () => button('new-task', 'Add task', 'plus-lg', q.project || q.id, 'w-primary');
const projectOptions = () => data.projects.map((p) => [p.id, p.name]);
export function projects() {
  const tasks = data.tasks,
    open = tasks.filter((t) => t.status !== 'Done');
  return (
    heading(
      'Project workspace',
      'Track delivery across three projects, see what is due, and follow work through review.',
      tools(
        go('index-3.html', 'Dashboard', 'speedometer2'),
        go('calendar.html', 'Project calendar', 'calendar3'),
        go('kanban-board.html', 'Open task board', 'kanban', true),
      ),
    ) +
    stats([
      ['Open tasks', open.length, 'list-task', 'View open tasks', 'kanban-board.html?open=1'],
      [
        'Due soon',
        open.filter((t) => t.date >= day() && t.date <= day(6)).length,
        'calendar-week',
        'See the next 7 days',
        'kanban-board.html?due=1',
      ],
      [
        'In review',
        tasks.filter((t) => t.status === 'Review').length,
        'eye',
        'Review queue',
        'kanban-board.html?status=Review',
      ],
      [
        'Completed',
        tasks.length - open.length,
        'check2-circle',
        'View completed tasks',
        'kanban-board.html?status=Done',
      ],
    ]) +
    '<h2>Active projects</h2>' +
    grid(
      data.projects.map((p) => {
        const rows = tasks.filter((t) => t.project === p.id),
          done = rows.filter((t) => t.status === 'Done').length;
        return panel(
          p.name,
          progress(
            'Completion',
            Math.round((done / rows.length) * 100),
            done + ' of ' + rows.length + ' tasks done',
          ) + go(href('projects', p.id), 'Project details', 'arrow-right'),
          icon('folder'),
          p.description,
        );
      }),
      'w-three',
    ) +
    panel(
      'Upcoming work',
      table(
        'tasks',
        open.sort((a, b) => a.date.localeCompare(b.date)),
      ),
      taskButton(),
    )
  );
}
export function project() {
  const p = q.id ? record('projects', q.id) : data.projects[0];
  return !p
    ? missing('projects', 'projects')
    : heading(
        p.name,
        p.description,
        tools(go('kanban-board.html?project=' + p.id, 'View board'), taskButton()),
      ) +
        panel(
          'Project tasks',
          table(
            'tasks',
            data.tasks.filter((t) => t.project === p.id),
          ),
        );
}
export function kanban() {
  const rows = data.tasks.filter(
    (t) =>
      (!q.project || q.project === t.project) &&
      (!q.status || q.status === t.status) &&
      (!q.open || t.status !== 'Done') &&
      (!q.due || (t.status !== 'Done' && t.date >= day() && t.date <= day(6))),
  );
  return (
    heading(
      'Task board',
      'Move a task by dragging it or choosing its next status.',
      tools(go('calendar.html', 'Calendar', 'calendar3'), taskButton()),
    ) +
    tools(
      select('Project', 'project', [['', 'All projects'], ...projectOptions()], q.project, 'data-query'),
      select('Status', 'status', [['', 'All statuses'], ...steps], q.status, 'data-query'),
      link('kanban-board.html', 'Clear filters'),
      q.open ? tag('Open only') : q.due ? tag('Next 7 days') : '',
    ) +
    board('tasks', rows, 'status', steps)
  );
}
export function taskForm(r = {}) {
  return form(
    'task',
    field('Task', 'name', r.name, 'text', 'required maxlength="100"') +
      select('Project', 'project', projectOptions(), r.project) +
      select('Assignee', 'owner', owners(r.owner), r.owner) +
      select('Status', 'status', steps, r.status) +
      dateField('Due date', 'date', r.date),
    r.id ? 'Save task' : 'Create task',
    r.id,
  );
}
export function task() {
  const t = q.id ? record('tasks', q.id) : data.tasks[0];
  return !t
    ? missing('projects', 'projects')
    : heading(
        t.name,
        t.id + ' · ' + record('projects', t.project).name,
        tools(go('calendar.html', 'Calendar'), go('kanban-board.html', 'Board')),
      ) + panel('Task details', taskForm(t), tag(t.status));
}
export function calendar() {
  const offset = Math.min(520, Math.max(-520, parseInt(q.week) || 0));
  const start = day(7 * offset - ((new Date().getUTCDay() + 6) % 7));
  return (
    heading(
      'Project calendar',
      'Select a task to reschedule it or update its status.',
      tools(go('events.html', 'Events calendar'), go('kanban-board.html', 'Task board'), taskButton()),
    ) +
    panel(
      date(start) + ' – ' + date(day(6, start)),
      Array.from({ length: 7 }, (_, i) => {
        const d = day(i, start),
          tasks = data.tasks.filter((t) => t.date === d);
        return `<div class="w-row"><div><b>${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i]}</b><small>${date(d)}</small></div><div>${tasks.map((t) => tools(link(href('tasks', t.id), t.name), tag(t.status))).join('') || '<small>No tasks</small>'}</div></div>`;
      }).join(''),
      tools(
        go(params({ week: offset - 1 }), 'Previous', 'arrow-left'),
        go('calendar.html', 'Today'),
        go(params({ week: offset + 1 }), 'Next', 'arrow-right'),
      ),
    )
  );
}
