export const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const icon = (name) => `<i class="bi bi-${name}" aria-hidden="true"></i>`;
const brand = `<span class="brand"><img src="/logo.png" width="32" height="32" alt="">Nalika</span>`;
const initials = (name) =>
  esc(
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => Array.from(p)[0])
      .join('')
      .toUpperCase(),
  );
const money = (cents) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const when = (t) => esc(new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }));
const date = (t) =>
  esc(new Date(t).toLocaleDateString(undefined, { dateStyle: 'medium', timeZone: 'UTC' }));
const problem = '<p role="alert" class="problem" hidden></p>';
const submit = (label, ico = 'arrow-right') =>
  `${problem}<button class="control primary" type="submit">${label} ${icon(ico)}</button>`;
const input = (label, name, extra = '') =>
  `<label>${label}<input required name="${name}" ${extra}></label>`;
const pass = (current = false, name = 'password') =>
  input(
    current ? 'Password' : 'New password',
    name,
    `type="password" maxlength="256" ${current ? 'autocomplete="current-password"' : 'autocomplete="new-password" minlength="15" aria-describedby="hint"'}`,
  ) +
  (current ? '' : '<small id="hint">Use at least 15 characters. A few unrelated words work well.</small>');
const roles = (selected) =>
  `<label>Role<select name="role">${['Viewer', 'Member', 'Admin'].map((r) => `<option ${r === selected ? 'selected' : ''}>${r}</option>`).join('')}</select></label>`;
const button = (action, ico, label, id = '', cls = '') =>
  `<button type="button" class="control ${cls}" data-action="${action}" data-id="${id}">${icon(ico)}${label}</button>`;
const empty = (title, body, ico = 'inbox') =>
  `<div class="blank">${icon(ico)}<h3>${title}</h3><p>${body}</p></div>`;
const themeButton = () =>
  `<button class="control square" type="button" aria-label="Toggle light and dark mode" data-action="theme">${icon(document.documentElement.dataset.bsTheme === 'dark' ? 'sun' : 'moon-stars')}</button>`;
const tag = (status) => `<span class="status ${status}">${status}</span>`;
const compact = (n) => Number(n).toLocaleString('en-US');
const roleHelp =
  '<small>Viewers can read workspace records. Members manage orders, customers, stock, support and returns. Admins also issue credit and manage access.</small>';
const head = (title, subtitle, action = '') =>
  `<div class="heading"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
function demoDetails(demo) {
  const credential = (name, label) => `<div class="demo-value">
    <div><small>${label}<span role="status" class="copy-feedback"></span></small><code data-credential="${name}">${esc(demo[name])}</code></div>
    <button class="control square" type="button" data-action="copy-credential" data-id="${name}"
      aria-label="Copy demo ${name}" title="Copy ${name}">${icon('copy')}</button>
  </div>`;
  return `<section class="demo-details" aria-label="Demo credentials">
   <div class="demo-heading"><h2>${icon('key')} Demo credentials</h2>
   <button type="button" data-action="restore-credentials" hidden>Restore</button></div>
   ${credential('email', 'Email address')}${credential('password', 'Password')}
  </section>`;
}

export function login(invitation, setup, error, credentials) {
  const demo = !invitation && !setup && credentials;
  const signup = !!invitation;
  const title = signup
    ? invitation.email
      ? 'Accept invitation'
      : 'Create your workspace'
    : demo
      ? 'Explore Nalika'
      : 'Welcome back';
  const email = input(
    'Email address',
    'email',
    `type="email" autocomplete="username" maxlength="254" ${demo ? 'value="' + esc(demo.email) + '"' : invitation?.email ? 'readonly value="' + esc(invitation.email) + '"' : ''}`,
  );
  return `<main class="auth" tabindex="-1">
    <div class="mode">${themeButton()}</div>
    <div class="login${demo ? ' demo-login' : ''}">${brand}
      <section class="panel">
       <h1>${title}</h1>
       <p>${signup ? (invitation.email ? 'Join this workspace as a ' + invitation.role + '.' : 'Set up the first administrator account.') : setup ? 'Open the private setup link from the server to create the first administrator.' : demo?.hosted ? 'Sign in with the details below. Use sample data only.' : demo ? 'Sign in to try the dashboard with sample data.' : 'Sign in to your operations workspace.'}</p>
       ${error ? `<p role="alert" class="problem">${esc(error)}</p>` : ''}
       ${
         !signup && setup
           ? button('reload', 'arrow-clockwise', 'Check setup')
           : `<form method="post" data-form="${signup ? 'enroll' : 'login'}">
         ${signup ? input('Full name', 'name', 'autocomplete="name" maxlength="70"') : ''}
         ${email}${demo ? input('Password', 'password', `type="password" maxlength="256" autocomplete="current-password" value="${esc(demo.password)}"`) : pass(!signup)}${submit(signup ? (invitation.email ? 'Join workspace' : 'Create workspace') : 'Sign in')}
       </form>`
       }
       ${demo ? demoDetails(demo) : ''}
      </section>
      <div class="secure">${demo ? icon('arrow-counterclockwise') + (demo.hosted ? 'Resets on sign-out or after 30 minutes' : 'Demo resets on server restart') : icon('shield-check') + 'Access by invitation only'}</div>
    </div></main>`;
}
export const sections = {
  orders: ['bag', 'Orders'],
  customers: ['person-lines-fill', 'Customers'],
  inventory: ['boxes', 'Inventory'],
  tickets: ['headset', 'Support'],
  returns: ['arrow-return-left', 'Returns'],
  team: ['people', 'Team'],
  history: ['clock-history', 'Activity'],
  account: ['person-circle', 'Account'],
};
export function shell(session, route) {
  const { user, grants } = session;
  const links = Object.entries(sections).filter(
    ([id]) => grants.admin || !['team', 'history'].includes(id),
  );
  return `<div class="workspace">
   <aside>
     <a class="home" href="#orders" aria-label="Nalika orders">${brand}</a>
     <span class="caption">Workspace</span>
     <nav aria-label="Workspace">${links.map(([id, [ico, title]]) => `<a href="#${id}" ${route === id ? 'aria-current="page"' : ''}>${icon(ico)}${title}</a>`).join('')}</nav>
     <div class="identity"><span class="avatar">${initials(user.name)}</span><div><strong>${esc(user.name)}</strong><small>${user.role}</small></div></div>
     ${button('logout', 'box-arrow-left', 'Sign out', '', 'quiet')}
   </aside>
   <div class="content">
     <header><span class="mobile">${brand}</span><div class="crumb">Operations ${icon('chevron-right')} <strong>${sections[route][1]}</strong></div>
     <div class="actions"><button type="button" class="control square" data-action="refresh" aria-label="Refresh page">${icon('arrow-clockwise')}</button>${themeButton()}
       <button type="button" class="control square mobile" data-action="logout" aria-label="Sign out">${icon('box-arrow-left')}</button></div>
     </header>
     <main tabindex="-1"><p role="status">Loading…</p></main>
   </div></div>`;
}
export function orderPage(session) {
  return `${head('Orders', 'Track orders from processing to fulfillment.', session.grants.orders ? button('create', 'plus-lg', 'New order', '', 'primary') : '<span class="label">View only</span>')}
   <div class="queue" role="group" aria-label="Order status"></div>
   <section class="panel list">
    <form method="post" class="tools" data-form="search" role="search">
      <label class="query">${icon('search')}<input type="search" aria-label="Search orders" name="q" maxlength="100" placeholder="Search orders or customers"></label>
      <select aria-label="Sort orders" name="sort"><option value="latest">Newest first</option><option value="value">Highest total</option></select>
    </form>
    <div id="rows" aria-live="polite"></div>
   </section>`;
}
export function filters(counts, active) {
  const icons = {
    All: 'bag',
    Processing: 'hourglass-split',
    Ready: 'box-seam',
    Fulfilled: 'check-circle',
    Cancelled: 'x-circle',
  };
  return Object.keys(icons)
    .map(
      (status) =>
        `<button type="button" data-action="filter" data-id="${status}" class="stat ${status}" aria-pressed="${(active || 'All') === status}"><span>${icon(icons[status])}${status === 'All' ? 'All orders' : status}</span><strong>${compact(counts[status])}</strong></button>`,
    )
    .join('');
}
export function rows({ rows, total, page, last, size }, filtered) {
  if (!rows.length)
    return filtered
      ? empty('No matching orders', 'Try another search or status.') +
          `<div class="clear">${button('clear', 'arrow-counterclockwise', 'Clear filters')}</div>`
      : empty('No orders yet', 'New orders will appear here.', 'bag');
  const first = (page - 1) * size + 1;
  return `<table class="orders"><thead><tr>${['Order', 'Customer', 'Product', 'Status', 'Total', ''].map((s) => `<th scope="col">${s}</th>`).join('')}</tr></thead>
  <tbody>${rows
    .map(
      (o) => `<tr data-row="${o.id}">
    <td><button class="text-btn" data-action="order" data-id="${o.id}">ORD-${o.id}</button><small>${date(o.created)}</small></td>
    <td><span class="customer">${esc(o.customer)}</span></td>
    <td>${esc(o.product)}<small>Qty ${compact(o.quantity)}</small></td>
    <td>${tag(o.status)}</td><td>${money(o.cents)}</td><td>${icon('chevron-right')}</td>
  </tr>`,
    )
    .join('')}</tbody></table>
  <div class="pager"><span>${compact(first)}–${compact(first + rows.length - 1)} of ${compact(total)}</span>
    <div class="actions"><button class="control square" data-action="prev" aria-label="Previous page" ${page <= 1 ? 'disabled' : ''}>${icon('chevron-left')}</button>
      ${page} / ${last}
      <button class="control square" data-action="next" aria-label="Next page" ${page >= last ? 'disabled' : ''}>${icon('chevron-right')}</button></div>
  </div>`;
}
export const modal = (title, body) =>
  `<div class="modal-top"><h2 id="modal-heading">${title}</h2><button class="control square" type="button" data-action="close" aria-label="Close dialog">${icon('x-lg')}</button></div>${body}`;
export const create = ({ customers, items }) =>
  modal(
    'New order',
    `<form method="post" data-form="create">
  ${input('Customer', 'customer', 'maxlength="100" autocomplete="off" list="customer-options"')}
  <datalist id="customer-options">${customers.map((c) => `<option value="${esc(c.name)}"></option>`).join('')}</datalist>
  ${input('Product', 'product', 'maxlength="100" autocomplete="off" list="product-options"')}
  <datalist id="product-options">${items.map((i) => `<option value="${esc(i.name)}">${i.stock === null ? 'Uncounted' : i.stock + ' on hand'}</option>`).join('')}</datalist>
  <div class="pair">${input('Quantity', 'quantity', 'type="number" step="1" min="1" max="9999" value="1"')}
  ${input('Total (USD)', 'amount', 'inputmode="decimal" placeholder="0.00" maxlength="10"')}</div>
  <small>Choose existing names or type new ones to create records. New products start uncounted. Enter the total for all units.</small>${submit('Create order', 'plus-lg')}</form>`,
  );
const eventTarget = (subject) => {
  const matched = /^(ORD|SKU|CUS|RET|TKT)-(\d+)$/.exec(subject);
  if (!matched) return `<span>${esc(subject)}</span>`;
  const route = { ORD: 'order', SKU: 'inventory', CUS: 'customers', RET: 'returns', TKT: 'tickets' }[
    matched[1]
  ];
  return `<button data-action="${route}" data-id="${matched[2]}" class="text-btn">${esc(subject)}</button>`;
};
const events = (items, compact = false) =>
  items.length
    ? `<ol class="events">${items
        .map(
          (
            e,
          ) => `<li><div><strong>${esc(e.action)}</strong><small>${esc(e.name)} · ${when(e.at)}</small></div>
 ${compact ? '' : eventTarget(e.subject)}</li>`,
        )
        .join('')}</ol>`
    : '<p>No changes recorded yet.</p>';
export function order({ order: o, next, history }, editable, related = '') {
  return modal(
    'ORD-' + o.id,
    `<div class="order-summary"><strong>${esc(o.customer)}</strong>${tag(o.status)}</div>
   <dl>${[
     ['Product', esc(o.product)],
     ['Placed', date(o.created)],
     ['Quantity', compact(o.quantity)],
     ['Order total', money(o.cents)],
   ]
     .map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`)
     .join('')}</dl>
   ${
     editable && next.length
       ? `<form method="post" data-form="status" data-id="${o.id}">
     <input type="hidden" name="version" value="${o.version}">
     <label>Next status<select name="status">${next.map((s) => `<option>${s}</option>`).join('')}</select></label>
     <small data-final hidden>Cancelled orders cannot be reopened.</small>
     ${submit('Update order', 'check-lg')}</form>`
       : ''
   }
   ${related}<h3>Order history</h3>${events(history, true)}`,
  );
}
export function team({ users, invitations }, me, demoId, hosted) {
  return `${head('Team', hosted ? 'Try changing a sample teammate’s role. Invitations are available in the private starter.' : 'Manage who can access your workspace.', hosted ? '' : button('invite', 'person-plus', 'Invite member', '', 'primary'))}
  <section class="panel padded"><h2>Members · ${users.length}</h2>
  ${users
    .map(
      (
        u,
      ) => `<div class="item"><span class="avatar">${initials(u.name)}</span><div class="grow"><strong>${esc(u.name)}${u.id === me ? ' (you)' : ''}</strong><small>${esc(u.email)}</small></div>
   <span class="label">${u.enabled ? u.role : 'Suspended'}</span>
   ${u.id === me || u.id === demoId ? '' : button('member', 'pencil', 'Edit', u.id)}</div>`,
    )
    .join('')}</section>
  <section class="panel padded"><h2>Pending invitations</h2>${invitations.length ? invitations.map((i) => `<div class="item"><div class="grow"><strong>${esc(i.email)}</strong><small>${i.role} · Expires ${when(i.expires)}</small></div>${button('withdraw', 'x-lg', 'Revoke', i.id)}</div>`).join('') : '<p>No outstanding invitations.</p>'}</section>`;
}
export const invite = () =>
  modal(
    'Invite member',
    `<form method="post" data-form="invite">${input('Email address', 'email', 'type="email" maxlength="254"')}${roles('Viewer')}${roleHelp}${submit('Create invitation', 'link-45deg')}</form>`,
  );
export const invitationLink = (link) =>
  modal(
    'Invitation ready',
    `<p>Share this one-use link privately with the recipient. It expires in 24 hours. No email was sent.</p>
 <label>Invitation link<input name="link" readonly value="${esc(link)}"></label><div class="actions">${button('copy', 'copy', 'Copy link', '', 'primary')}${button('close', 'check-lg', 'Done')}</div>`,
  );
export const editMember = (user) =>
  modal(
    'Edit access',
    `<p>${esc(user.name)} · ${esc(user.email)}</p><form method="post" data-form="member" data-id="${user.id}">${roles(user.role)}${roleHelp}
 <label>Account<select name="enabled"><option value="1">Active</option><option value="0" ${user.enabled ? '' : 'selected'}>Suspended</option></select></label>
 <small>Saving signs this member out and cancels invitations they issued.</small>${submit('Save access', 'check-lg')}</form>`,
  );
export const historyPage = (items) =>
  head('Activity', 'The latest 100 account and order events.') +
  `<section class="panel padded">${events(items)}</section>`;
export function account(user, sessions, demoId, hosted) {
  const demo = user.id === demoId;
  return `${head('Account', hosted ? 'This demo resets on sign-out or after 30 minutes.' : demo ? 'The demo password resets on server restart.' : 'Manage your password and connected devices.')}
 <section class="panel padded"><div class="item"><span class="avatar">${initials(user.name)}</span><div class="grow"><h2>${esc(user.name)}</h2><small>${esc(user.email)} · ${user.role}</small></div>${demo ? '<span class="label">Demo</span>' : button('password', 'key', 'Change password')}</div></section>
 <section class="panel padded"><h2>Active sessions</h2>
 ${sessions
   .map(
     (
       s,
     ) => `<div class="item">${icon('display')}<div class="grow"><strong>${s.device}</strong><small>Last active ${when(s.seen)}</small></div>
 ${s.current ? '<span class="label">This session</span>' : button('revoke', 'box-arrow-left', 'Sign out', s.id)}</div>`,
   )
   .join('')}</section>`;
}
export const changePassword = () =>
  modal(
    'Change password',
    `<form method="post" data-form="password">${pass(true, 'current')}${pass()}<small>Other sessions will be signed out.</small>${submit('Update password', 'check-lg')}</form>`,
  );

export { money, when, date, submit, input, button, head, empty, events };
