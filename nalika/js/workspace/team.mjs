import { db } from './store.mjs?v=4.0.0-alpha.25';
import {
  roles,
  editable,
  flexible,
  capabilities,
  previewRole,
  can,
  devices,
  currentId,
  historyFor,
  findRecord,
  isMember,
  invitationState,
  updateAccess,
  requireAccess,
} from './access-model.mjs?v=4.0.0-alpha.25';
import {
  q,
  data,
  esc,
  icon,
  options,
  heading,
  tools,
  button,
  field,
  select,
  show,
  form,
  modal,
  flash,
  go,
  main,
} from './ui.mjs?v=4.0.0-alpha.25';

const tabs = {
  members: ['Members', 'people'],
  invitations: ['Invitations', 'envelope'],
  roles: ['Permissions', 'shield-check'],
  sessions: ['Sessions', 'display'],
  history: ['History', 'clock-history'],
};
const currentTab = () => (q.id ? 'history' : Object.hasOwn(tabs, q.tab) ? q.tab : 'members');
const access = (key) => can(previewRole(), key, data);
const admin = () => access('admin');
const date = (ts) =>
  new Date(ts).toLocaleString(NalikaLocale.locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
const relative = (ts) => {
  if (!ts) return 'No sign-in yet';
  const elapsed = Math.max(0, Date.now() - ts);
  const minutes = Math.floor(elapsed / 60000);
  const n = minutes < 60 ? minutes : Math.floor(minutes / (minutes < 1440 ? 60 : 1440));
  const unit = minutes < 60 ? 'min' : minutes < 1440 ? 'hour' : 'day';
  if (n && NalikaLocale.lang !== 'en')
    return NalikaLocale.relative.format(-n, unit === 'min' ? 'minute' : unit);
  return !n ? 'Just now' : n + ' ' + unit + (n > 1 && unit !== 'min' ? 's' : '') + ' ago';
};
const tabLink = (tab, text, ico = '') => go('team.html?tab=' + tab, text, ico);
const action = (op, title, ico = '', id = '', cls = '') => button('team-' + op, title, ico, id, cls);
const historyLink = (id) =>
  go('team.html?tab=history&id=' + encodeURIComponent(id), 'View history', 'clock-history');
const label = (s, tone = '') => `<span class="w-tag ${tone}">${esc(s)}</span>`;
const badge = (s) =>
  label(
    s,
    ['Active', 'Accepted'].includes(s)
      ? 'good'
      : s === 'Pending'
        ? 'warm'
        : ['Revoked', 'Suspended'].includes(s)
          ? 'bad'
          : 'tm-muted',
  );
const mark = (ico, ink = 'blue') => `<span class="tm-mark" data-ink="${ink}">${icon(ico)}</span>`;
const display = (row) => {
  const initials = row.name
    .split(' ')
    .map((w) => Array.from(w)[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const ink =
    { Admin: 'gold', Support: 'green', Member: 'blue', Viewer: 'gray', Billing: 'purple' }[row.role] ||
    'blue';
  return `<span class="tm-person"><span aria-hidden="true" class="tm-mark" data-ink="${ink}">${esc(initials)}</span><span><b>${esc(row.name)}</b>${row.id === currentId ? '<small class="tm-you">You</small>' : ''}<small>${esc(row.email)}</small></span></span>`;
};
const who = (row) =>
  `<div class="tm-person">${mark('envelope')}<span><b>${esc(row.email)}</b><small>${esc(row.invitedRole || row.role)} invitation</small></span></div>`;
const includes = (row, query) =>
  [row.name, row.email, row.role, NalikaLocale.t(row.role)].join(' ').toLowerCase().includes(query);
function filters(title, placeholder, states, extra = true) {
  return `<div class="tm-tools"><h2>${title}</h2><div class="tm-fields">
    <label class="tm-search">${icon('search')}<input type="search" data-team-search aria-label="${placeholder}" placeholder="${placeholder}" maxlength="100"></label>
    ${extra ? `<select aria-label="Filter by role" data-team-role>${options([['', 'All roles'], ...roles])}</select>` : ''}
    <select aria-label="Filter ${title.toLowerCase()}" data-team-filter>${options(states)}</select>
    </div></div>`;
}
const matches = () => ({
  query: main.querySelector('[data-team-search]')?.value.trim().toLowerCase() || '',
  role: main.querySelector('[data-team-role]')?.value || '',
  state: main.querySelector('[data-team-filter]')?.value || '',
});
const noMatches = () =>
  `<div class="tm-empty">${icon('search')}<p>No results for these filters.</p>${action('clear', 'Clear filters')}</div>`;
function roster(invites = false, { query = '', role = '', state = '' } = {}) {
  const all = data.team
    .filter((r) => (invites ? !!r.created : isMember(r)))
    .map((r) => (invites && r.invitedRole ? { ...r, role: r.invitedRole } : r));
  const statusOf = (r) => (invites ? invitationState(r) : r.status);
  const rows = all.filter(
    (r) => (!state || state === statusOf(r)) && (!role || role === r.role) && includes(r, query),
  );
  const headings = invites
    ? ['Email address', 'Role', 'Status', 'Expires']
    : ['Team member', 'Role', 'Status', 'Last active'];
  const op = invites ? 'invitation' : 'member';
  return (
    (rows.length
      ? `<div class="tm-rows" role="list" aria-label="${invites ? 'Invitations' : 'Members'}">
    <div class="tm-row tm-head" aria-hidden="true">${headings.map((h) => '<span>' + h + '</span>').join('')}</div>
    ${rows
      .map((r) => {
        const state = statusOf(r);
        const time = invites
          ? ['Pending', 'Expired'].includes(state)
            ? new Date(r.expires).toLocaleDateString(NalikaLocale.locale, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : '—'
          : r.id === currentId
            ? 'Online now'
            : relative(r.seen);
        return `<div role="listitem"><button type="button" class="tm-row" data-action="team-${op}" data-id="${esc(r.id)}" aria-haspopup="dialog">
        ${invites ? `<span class="tm-person">${mark('envelope')}<b>${esc(r.email)}</b></span>` : display(r)}
        <span class="tm-role">${esc(r.role)}</span><span class="tm-state">${badge(state)}</span>
        <span class="tm-time">${time === '—' || (!r.seen && !invites) ? '' : `<span class="tm-prefix">${invites ? (state === 'Expired' ? 'Expired' : 'Expires') : 'Last active'} </span>`}${time}</span>${icon('chevron-right')}
      </button></div>`;
      })
      .join('')}</div>`
      : noMatches()) +
    `<div class="tm-count" role="status">${rows.length} of ${all.length} ${invites ? 'invitations' : 'members'}</div>`
  );
}
function directory(invites) {
  return (
    `<section class="w-panel tm-directory">${filters(invites ? 'Invitations' : 'Members', invites ? 'Search invitations' : 'Search members', [['', 'All statuses'], ...(invites ? ['Pending', 'Expired', 'Revoked', 'Accepted'] : ['Active', 'Suspended'])])}
    <div id="tm-list">${roster(invites)}</div></section>` +
    (invites
      ? '<p class="tm-note">Sample invitations expire after seven days. Open a row to review or simulate acceptance. No email is sent.</p>'
      : '')
  );
}

function matrix() {
  const role = previewRole();
  return `<section class="w-panel tm-directory">
   <div class="tm-tools"><div><h2>Role permissions</h2><p>${admin() ? 'Edit Support, Billing or Member. Admin and Viewer have fixed access.' : 'Exit preview to edit permissions.'}</p></div>
     ${admin() ? action('edit', 'Edit role', 'pencil', 'Support') : ''}</div>
   <div class="tm-matrix">
    <table aria-label="Permissions by role"><thead><tr><th scope="col">Workspace action</th>${roles.map((r) => `<th scope="col" data-current="${r === role}">${esc(r)}</th>`).join('')}</tr></thead>
    <tbody>${Object.entries(capabilities)
      .map(
        ([k, name]) => `<tr><th scope="row">${name}</th>
      ${roles
        .map((r) => {
          const enabled = can(r, k, data);
          return `<td data-current="${r === role}" data-enabled="${enabled}">${icon(enabled ? 'check-lg' : 'dash-lg')}<span class="visually-hidden">${enabled ? 'Allowed' : 'Unavailable'}</span></td>`;
        })
        .join('')}</tr>`,
      )
      .join('')}</tbody></table>
   </div>
   <div class="tm-matrix-small">${roles
     .map(
       (r) => `<details ${r === role ? 'open' : ''}><summary>${r}</summary>
     ${Object.entries(capabilities)
       .map(
         ([k, name]) =>
           `<div data-enabled="${can(r, k, data)}">${icon(can(r, k, data) ? 'check-lg' : 'dash-lg')}<span class="visually-hidden">${can(r, k, data) ? 'Allowed' : 'Unavailable'}</span>${name}</div>`,
       )
       .join('')}
     ${admin() && editable.includes(r) ? action('edit', 'Edit ' + r, 'pencil', r) : ''}</details>`,
     )
     .join('')}</div>
   </section>
   <section class="w-panel tm-test"><div class="w-between"><div><h2>Check invitation access</h2>
   <p>Test the ${role} role with a simulated request. Only an Admin can invite teammates.</p></div>${action('check', 'Run check', 'play')}</div>
   <div id="tm-result" role="status"></div></section>`;
}
function sessions() {
  const { ended } = findRecord(data, 'DEVICES');
  const count = devices.filter((d) => !ended[d.id]).length;
  return `<section class="w-panel tm-directory">
   <div class="tm-tools"><div><h2>Account sessions</h2><p>${count} active · Sample devices for Aigars Silkalns</p></div>${access('sessions') && count > 1 ? action('end', 'Sign out other sessions', 'box-arrow-right', 'others') : ''}</div>
   ${devices
     .map(
       (d) => `<div class="tm-device">
      <div class="tm-person">${mark(d.icon)}<span><b>${d.name}</b><small>${d.device}${d.id === 'here' ? '' : ' · ' + (ended[d.id] ? 'Signed out ' + date(ended[d.id]) : 'Last active ' + relative(data.accessStart - d.ago * 3600000))}</small></span></div>
      ${d.id === 'here' ? label('Current', 'good') : ended[d.id] ? badge('Signed out') : access('sessions') ? action('end', 'Sign out', 'box-arrow-right', d.id) : badge('Active')}
    </div>`,
     )
     .join('')}
   </section><div class="w-between"><p class="tm-note">Signing out changes these samples only. Your actual devices stay connected.</p>${historyLink('DEVICES')}</div>`;
}
function timeline(items, compact = false) {
  return `<ol class="tm-timeline">${items
    .map((item) => {
      const row = findRecord(data, item.id);
      const head = item.category === 'Invitations' ? row.email : row.name;
      return `<li>${mark({ Members: 'person', Invitations: 'envelope', Permissions: 'shield-check', Sessions: 'display' }[item.category] || 'clock-history')}
      <div>${compact ? '' : `<a href="team.html?tab=history&id=${encodeURIComponent(item.id)}">${esc(head)}</a>`}
        <strong>${esc(item.title)}</strong><small>${esc(item.actor)} · ${date(item.time)}</small></div>
      ${compact ? '' : `<span class="tm-category">${esc(item.category)}</span>`}</li>`;
    })
    .join('')}</ol>`;
}
function events({ query = '', state = '' } = {}) {
  const items = historyFor(data, q.id).filter((e) => {
    const row = findRecord(data, e.id);
    return (
      (!state || state === e.category) &&
      [e.title, e.actor, row.email, row.name].join(' ').toLowerCase().includes(query)
    );
  });
  return items.length
    ? timeline(items)
    : query || state
      ? noMatches()
      : '<p class="tm-note">No changes recorded for this selection.</p>';
}
function history() {
  const selected = q.id && findRecord(data, q.id);
  return `<section class="w-panel tm-directory">
  ${filters('Change history', 'Search changes', [['', 'All changes'], 'Members', 'Invitations', 'Permissions', 'Sessions'], false)}
  ${q.id ? `<div class="tm-selection w-between"><b>${esc(selected?.name || 'Unknown record')}</b>${tabLink('history', 'Show all', 'x-lg')}</div>` : ''}
  <div id="tm-list">${events()}</div></section>
  <p class="tm-note">Team changes stay in this browser until you reset workspace data.</p>`;
}
export function team() {
  const tab = currentTab(),
    role = previewRole();
  const pending = data.team.filter((r) => invitationState(r) === 'Pending').length;
  const pick = `<label class="tm-picker">Preview as<select data-preview-role>${options(roles, role)}</select></label>`;
  const title = heading(
    'Team & access',
    'Manage members, permissions and account sessions.',
    pick +
      (admin()
        ? button('invite', 'Invite teammate', 'person-plus', '', 'w-primary')
        : button('exit-preview', 'Exit preview', 'x-lg')),
  );
  return (
    title +
    `<div class="tm-body">
  <nav class="tm-tabs" aria-label="Team sections">${Object.entries(tabs)
    .map(
      ([id, [text, ico]]) =>
        `<a href="team.html?tab=${id}" ${tab === id ? 'aria-current="page"' : ''}>${icon(ico)}${text}${id === 'invitations' && pending ? `<span aria-label="${pending} pending">${pending}</span>` : ''}</a>`,
    )
    .join('')}</nav>
  ${{ members: () => directory(false), invitations: () => directory(true), roles: matrix, sessions, history }[tab]()}
  <p class="tm-disclaimer">${icon('info-circle')} Role previews simulate access in this tab. The demo uses local records and has no authenticated accounts.</p>
 </div>`
  );
}
export function applyFilters() {
  const area = document.getElementById('tm-list');
  if (!area) return;
  const input = matches();
  area.innerHTML = currentTab() === 'history' ? events(input) : roster(currentTab() === 'invitations', input);
}

function sheet(title, content) {
  show(title, `<div class="tm-sheet">${content}</div>`);
  modal.scrollTop = 0;
  modal.querySelector('[data-action=close]').focus({ preventScroll: true });
}
const version = (row) => `<input type="hidden" name="version" value="${esc(row.revision || '')}">`;
const edit = (op, row, body, cta) => form('team-' + op, version(row) + body, cta, row.id);
function recent(row) {
  const changes = historyFor(data, row.id);
  return `<section class="tm-group"><h3>Recent changes</h3>${changes.length ? timeline(changes.slice(0, 3), true) + historyLink(row.id) : '<p>No changes yet.</p>'}</section>`;
}
const roleList = (role) =>
  `<div class="tm-grants">${Object.entries(capabilities)
    .filter(([k]) => can(role, k, data))
    .map(([, name]) => `<p>${icon('check-lg')}${name}</p>`)
    .join('')}</div>`;
function member(row) {
  const protectedUser = row.id === currentId;
  const active = row.status === 'Active';
  const editable = admin() && !protectedUser;
  sheet(
    'Member details',
    `<div class="w-between">${display(row)}${badge(row.status)}</div>
   ${
     editable
       ? edit(
           'role',
           row,
           select('Workspace role', 'role', roles, row.role, 'data-member-role') +
             `<div id="tm-grants">${roleList(row.role)}</div>`,
           'Save role',
         )
       : `<section class="tm-group"><h3>${esc(row.role)} permissions</h3>${roleList(row.role)}${protectedUser ? '<p>You always retain administrator access in this demo.</p>' : ''}</section>`
   }
   ${!active ? '<p>Access is suspended. Existing assignments are kept.</p>' : ''}
   ${editable ? action(active ? 'suspend' : 'restore', active ? 'Suspend access' : 'Restore access', active ? 'person-dash' : 'person-check', row.id, active ? 'tm-danger' : '') : ''}
   ${recent(row)}`,
  );
  const save = modal.querySelector('[data-form=team-role] button[type=submit]');
  if (save) save.disabled = true;
}
function invitation(row) {
  const state = invitationState(row);
  const pending = state === 'Pending';
  const accepted = state === 'Accepted';
  const actions = accepted
    ? action('member', 'View member', 'person', row.id)
    : !admin()
      ? ''
      : tools(
          pending ? action('accept', 'Simulate acceptance', 'person-check', row.id, 'w-primary') : '',
          action(
            'renew',
            pending ? 'Reset expiry' : 'Renew invitation',
            'arrow-clockwise',
            row.id,
            pending ? '' : 'w-primary',
          ),
          pending ? action('revoke', 'Revoke invitation', 'x-circle', row.id, 'tm-danger') : '',
        );
  sheet(
    'Invitation details',
    `${who(row)}<div class="w-between">${badge(state)}<small>Created ${date(row.created)}</small></div>
   ${pending || state === 'Expired' ? `<p>${pending ? 'Expires' : 'Expired'} ${date(row.expires)}</p>` : ''}
   ${actions}${recent(row)}`,
  );
}
function updateDraft(form) {
  const row = findRecord(data, form.dataset.id);
  const changed = flexible.some((k) => row.grants.includes(k) !== form.elements[k].checked);
  form.querySelector('button[type=submit]').disabled = !changed;
  form.querySelector('[data-edit-role]').disabled = changed;
  form.querySelector('[data-action=team-discard]').hidden = !changed;
}
function roleEditor(id) {
  const row = findRecord(data, id);
  sheet(
    'Edit role',
    edit(
      'rules',
      row,
      select('Role', 'editRole', editable, id, 'data-edit-role') +
        `<p>Changes apply to everyone with this role, including role previews.</p>
   <div class="tm-checks">${flexible.map((k) => `<label class="w-check"><input type="checkbox" name="${k}" ${row.grants.includes(k) ? 'checked' : ''}>${capabilities[k]}</label>`).join('')}</div>
   <small>Viewing records and managing your own sample sessions are included. Team administration stays with Admin.</small>${action('discard', 'Discard changes', 'arrow-counterclockwise', id)}`,
      'Save permissions',
    ) + recent(row),
  );
  updateDraft(modal.querySelector('form'));
}
function confirm(op, row, title, note, cta, extras = '') {
  show(title, edit(op, row, `<p>${note}</p>${extras}`, cta));
}
async function checkInvite() {
  const role = previewRole(),
    area = document.getElementById('tm-result'),
    trigger = main.querySelector('[data-action=team-check]');
  trigger.disabled = true;
  area.textContent = 'Checking invitation access…';
  try {
    const signal = AbortSignal.timeout(8000);
    const http =
      ['127.0.0.1', 'localhost'].includes(location.hostname) &&
      (await fetch('team.html', { method: 'HEAD', signal, cache: 'no-store' })).headers.get(
        'X-Nalika-Access',
      ) === '1';
    let status = admin() ? 200 : 403;
    if (http) {
      const result = await fetch('/__nalika/invitations/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ role }),
      });
      if (![200, 403].includes(result.status) || (await result.json()).role !== role) throw Error();
      status = result.status;
    }
    area.innerHTML =
      label(
        (http ? 'HTTP ' + status : 'Browser simulation') + ' · ' + (status === 403 ? 'Denied' : 'Allowed'),
        status === 403 ? 'bad' : 'good',
      ) + `<p>${role} ${status === 403 ? 'cannot' : 'can'} invite teammates. No invitation was created.</p>`;
  } catch {
    area.textContent = 'The demo check could not run. Try again.';
  } finally {
    trigger.disabled = false;
  }
}
export function teamAction(op, id) {
  const row = findRecord(data, id);
  if (op === 'clear') {
    for (const el of main.querySelectorAll('[data-team-search],[data-team-role],[data-team-filter]'))
      el.value = '';
    applyFilters();
    main.querySelector('[data-team-search]')?.focus();
    return;
  }
  if (op === 'check') return checkInvite();
  if (op === 'member' && row) return member(row);
  if (op === 'invitation' && row) return invitation(row);
  requireAccess(previewRole(), op === 'end' ? 'sessions' : 'admin', data);
  if (op === 'invite')
    return show(
      'Invite teammate',
      form(
        'invite',
        field(
          'Email address',
          'email',
          '',
          'email',
          'required maxlength="100" placeholder="name@example.com" autocomplete="off"',
        ) +
          select('Role', 'role', roles, 'Member') +
          '<p>Use a fictional address. The invitation expires in seven days and stays in this browser. No email will be sent.</p>',
        'Create invitation',
      ),
    );
  if (op === 'edit' || op === 'discard') return roleEditor(id);
  if (op === 'end') {
    const device = devices.find((d) => d.id === id);
    return confirm(
      'end',
      findRecord(data, 'DEVICES'),
      'Sign out ' + (device ? device.name : 'other sessions') + '?',
      'This changes the sample session list only. Your current browser stays connected.',
      'Sign out',
      `<input type="hidden" name="device" value="${esc(id)}">`,
    );
  }
  if (!row) throw Error('This record is no longer available.');
  const name = esc(row.name);
  if (op === 'accept')
    return confirm(
      op,
      row,
      'Accept sample invitation?',
      row.email ? esc(row.email) + ' will join as ' + esc(row.role) + '.' : '',
      'Add member',
      field('Display name', 'name', '', 'text', 'required maxlength="52" placeholder="Full name"'),
    );
  if (op === 'revoke')
    return confirm(
      op,
      row,
      'Revoke invitation?',
      name + ' will no longer be able to accept this sample invitation.',
      'Revoke invitation',
    );
  if (op === 'renew')
    return confirm(
      op,
      row,
      'Start a new seven-day window?',
      name + ' will have a pending invitation. No email will be sent.',
      'Confirm renewal',
    );
  if (op === 'suspend')
    return confirm(
      op,
      row,
      'Suspend access?',
      name + ' will be unavailable for new assignments. Existing work stays assigned.',
      'Suspend access',
    );
  if (op === 'restore')
    return confirm(
      op,
      row,
      'Restore access?',
      name + ' will return as ' + esc(row.role) + ' and can receive assignments.',
      'Restore access',
    );
}
export function teamSubmit(op, id, values, navigate) {
  const result = updateAccess(db, op, { id, version: values.version, fields: values });
  modal.close();
  const target =
    op === 'invite'
      ? 'invitations'
      : op === 'accept' || op === 'role' || op === 'restore' || op === 'suspend'
        ? 'members'
        : currentTab();
  navigate('team.html?tab=' + target);
  flash(result.title);
  main.querySelector('button[data-id="' + CSS.escape(result.id) + '"]')?.focus({ preventScroll: true });
}
export function teamChange(t) {
  if (t.matches('[data-team-role],[data-team-filter]')) return applyFilters();
  if (t.matches('[data-member-role]')) {
    document.getElementById('tm-grants').innerHTML = roleList(t.value);
    t.form.querySelector('button[type=submit]').disabled =
      findRecord(data, t.form.dataset.id).role === t.value;
  }
  if (t.matches('[data-form=team-rules] input[type=checkbox]')) updateDraft(t.form);
  if (t.matches('[data-edit-role]')) {
    roleEditor(t.value);
    modal.querySelector('[data-edit-role]').focus();
  }
}
main.addEventListener('input', (e) => {
  if (e.target.matches('[data-team-search]')) applyFilters();
});
