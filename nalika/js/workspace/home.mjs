import { db } from './store.mjs?v=4.0.0-alpha.23';
import { queue, href, day } from './model.mjs?v=4.0.0-alpha.23';
import {
  data,
  activity,
  esc,
  q,
  params,
  heading,
  panel,
  grid,
  stats,
  go,
  link,
  tools,
  button,
  form,
  select,
  icon,
  tag,
  empty,
} from './ui.mjs?v=4.0.0-alpha.23';
export const inbox = () => queue(data, db.read('flags', {}));
const sections = [
  ['commerce', 'Commerce', 'bag', 'Track sales and fulfill orders.'],
  ['saas', 'SaaS & Billing', 'wallet2', 'Review plans, seats and invoices.'],
  ['crm', 'CRM & Sales', 'funnel', 'Move opportunities forward.'],
  ['index-2', 'Projects', 'kanban', 'Plan tasks and check delivery.'],
  ['support', 'Support', 'headset', 'Respond to customer questions.'],
  ['reports', 'Reports', 'bar-chart', 'Compare periods and export records.'],
];
function log(items) {
  return (
    items
      .map(
        (r) =>
          `<div class="w-row"><div>${link(href(r.kind, r.id), r.title)}<small>${esc(r.id)} · ${esc(new Date(r.time).toLocaleString(NalikaLocale.locale))}</small></div>${tag(r.kind)}</div>`,
      )
      .join('') || empty('Changes to your records will appear here.')
  );
}
export function home() {
  const unread = inbox().filter((r) => !r.read && !r.later);
  return (
    heading(
      'Workspace home',
      'Your team’s accounts, tasks and decisions in one place.',
      tools(
        go('../index.html#examples', 'Workflow gallery', 'grid'),
        go('activity-center.html', 'Activity', 'clock-history'),
        go('action-inbox.html', 'Action inbox', 'bell', true),
      ),
    ) +
    stats([
      ['Needs attention', unread.length, 'bell', 'Open inbox', 'action-inbox.html'],
      [
        'Ready to ship',
        data.orders.filter((r) => r.status === 'Ready').length,
        'truck',
        'Review orders',
        'orders.html?status=Ready',
      ],
      [
        'Follow-ups due',
        data.followups.filter((r) => !r.done && r.date <= day()).length,
        'calendar-check',
        'Review follow-ups',
        'follow-ups.html?due=1',
      ],
      [
        'Open tickets',
        data.tickets.filter((r) => r.status !== 'Resolved').length,
        'headset',
        'View tickets',
        'support.html?open=1',
      ],
    ]) +
    '<h2>Workspaces</h2>' +
    grid(
      sections.map(
        ([id, title, ico, sub]) =>
          `<a class="w-panel w-tile" href="${id}.html"><div class="w-between">${icon(ico)}${icon('arrow-up-right')}</div><h3>${title}</h3><p>${sub}</p></a>`,
      ),
      'w-three',
    ) +
    grid([
      panel('Recent activity', log(activity.slice(0, 4)), go('activity-center.html', 'History')),
      panel(
        'Quick links',
        tools(
          go('customer-profile.html?id=CUS-207', 'Slate Logistics', 'person'),
          go('calendar.html', 'Calendar', 'calendar3'),
          go('team.html', 'Team', 'people'),
          go('layout-builder.html', 'Layout builder', 'columns-gap'),
          go('appearance.html', 'Appearance', 'sliders'),
          go('components.html', 'Components', 'grid'),
          go('starter.html', 'Starter', 'file-earmark-code'),
        ),
      ),
    ])
  );
}
export function actions() {
  const items = inbox(),
    rows = items.filter((t) =>
      q.filter === 'later' ? t.later : !t.later && (!q.filter || t.read === false),
    );
  const item = rows.find((t) => t.id === q.id) || rows[0];
  return (
    heading(
      'Action inbox',
      'Urgent unassigned tickets, overdue follow-ups and low stock.',
      go('activity-center.html', 'Activity', 'clock-history'),
    ) +
    tools(
      ...[
        ['', 'Inbox'],
        ['unread', 'Unread'],
        ['later', 'Snoozed'],
      ].map(([value, label]) => go(params({ filter: value, id: '' }), label, '', (q.filter || '') === value)),
    ) +
    grid([
      panel(
        'Queue · ' + rows.length,
        rows
          .map(
            (r) =>
              `<a class="w-period ${item === r ? 'w-selected' : ''}" href="${esc(params({ id: r.id }))}"><b>${r.read ? '' : '● '}${esc(r.title)}</b><small>${esc(r.detail)}</small></a>`,
          )
          .join('') || empty('You’re caught up.'),
      ),
      item
        ? panel(
            item.title,
            `<div class="w-stack"><p>${esc(item.detail)} · ${esc(item.id)}</p>${item.later ? '<small>Returns ' + esc(new Date(item.until).toLocaleString(NalikaLocale.locale)) + '</small>' : ''}${tools(button('read', item.read ? 'Mark unread' : 'Mark read', 'check2', item.id), button('snooze', item.later ? 'Unsnooze' : 'Snooze 1 hour', 'clock', item.id))}${go(href(item.kind, item.id), 'Open record', 'arrow-right', true)}</div>`,
            tag(item.kind),
          )
        : panel('Details', empty('No action needed.')),
    ])
  );
}
export function historyPage() {
  const items = activity.filter((a) => !q.scope || a.kind === q.scope);
  return (
    heading(
      'Activity center',
      'Review changes made in this browser. Clearing history keeps your record edits.',
      button('clear', 'Clear history', 'trash'),
    ) +
    panel(
      'Recent activity',
      log(items),
      select(
        'Scope',
        'scope',
        [['', 'Everything'], ...new Set(activity.map((r) => r.kind))],
        q.scope,
        'data-query',
      ),
    )
  );
}
export const settings = () =>
  heading('Workspace settings', 'Manage your local demo and team.', go('team.html', 'Team', 'people')) +
  grid([
    panel(
      'Personalization',
      tools(
        go('appearance.html', 'Appearance', 'palette'),
        go('activity-center.html', 'Activity', 'clock-history'),
      ),
    ),
    panel(
      'Team & access',
      tools(
        go('team.html?tab=invitations', 'Invitations', 'envelope'),
        go('team.html?tab=roles', 'Permissions', 'shield-check'),
        go('team.html?tab=sessions', 'Account sessions', 'display'),
        go('team.html?tab=history', 'Change history', 'clock-history'),
      ),
    ),
    panel(
      'Demo data',
      button('reset', 'Reset demo data', 'arrow-counterclockwise'),
      '',
      'Reset records, team history, sample sessions, views and appearance in this browser. Use fictional information only.',
    ),
  ]);
export function appearance() {
  const pref = db.read('appearance', {});
  return (
    heading(
      'Appearance & layout',
      'Choose a theme for all Nalika pages and customize the workspace layout.',
      tools(
        go('workspace-settings.html', 'Settings', 'gear'),
        go('layout-builder.html', 'Layout builder', 'columns-gap', true),
      ),
    ) +
    panel(
      'Preferences',
      `<div class="w-appearance">${form(
        'appearance',
        select('Theme', 'theme', ['Dark', 'Light', 'System'], pref.theme) +
          select('Table density', 'density', ['Comfortable', 'Compact'], pref.density) +
          select('Desktop sidebar', 'sidebar', ['Expanded', 'Collapsed'], pref.sidebar),
        'Save preferences',
      )}
      <figure class="w-pref-preview">
        <figcaption>Layout preview</figcaption>
        <div class="w-sample" aria-hidden="true">
          <div class="w-sample-rail">${icon('grid')}${icon('bag')}${icon('people')}${icon('gear')}</div>
          <div class="w-sample-main">
            <div class="w-sample-head">Sales <span>+12.5%</span></div>
            <div class="w-sample-bars">${[35, 44, 37, 59, 52, 73, 51, 61, 75, 58, 80, 95]
              .map((height) => `<i style="height:${height}%"></i>`)
              .join('')}</div>
            <div class="w-sample-row">Orders <b>148</b></div>
            <div class="w-sample-row">Revenue <b>$8,720</b></div>
            <div class="w-sample-row">Customers <b>92</b></div>
          </div>
        </div>
        <small>System follows the light or dark setting on your device.</small>
      </figure></div>`,
    )
  );
}
export function applyLayout() {
  const { density, sidebar } = db.read('appearance', {});
  document.documentElement.classList.toggle('w-compact', density === 'Compact');
  document.documentElement.classList.toggle('nk-sidebar-hidden', sidebar === 'Collapsed');
  document.querySelector('.nk-desktop-toggle').setAttribute('aria-expanded', String(sidebar !== 'Collapsed'));
}
export const starter = () =>
  heading(
    'Starter page',
    'Use this page as a starting point for your own workspace.',
    tools(
      go('components.html', 'Component library', 'grid'),
      go('layout-builder.html', 'Layout builder', 'columns-gap', true),
    ),
  ) +
  grid([
    panel(
      'Standalone project',
      '<p>Choose your navigation and theme in Layout builder. Export the ZIP and open index.html for a complete store demo. Use starter.html for a blank canvas and paste in any of the five included recipes.</p>',
      go('layout-builder.html', 'Build a layout', 'arrow-right'),
    ),
    panel(
      'Workspace page',
      '<p>This page uses the shared sidebar, toolbar and workspace data. Edit the starter function in js/workspace/home.mjs to add your content, then use the component library to inspect examples.</p>',
      go('components.html', 'View examples', 'grid'),
    ),
  ]);
