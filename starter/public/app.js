import * as view from './views.js';

const $ = (s) => document.querySelector(s);
const app = $('#app'),
  modal = $('#modal'),
  message = $('#message');
let session,
  route,
  users = [],
  pageVersion = 0,
  requestVersion = 0,
  searchTimer,
  noticeTimer;
const updates = 'BroadcastChannel' in window ? new BroadcastChannel('nalika-identity') : null;
const query = { status: '', q: '', sort: 'latest', page: 1 };
let key;
function notice(text) {
  clearTimeout(noticeTimer);
  message.textContent = text;
  noticeTimer = setTimeout(() => (message.textContent = ''), 4000);
}
function fail(error, form) {
  if (error.status === 401 && session?.user) {
    signedOut('Your session ended. Sign in again.');
    return;
  }
  if (form && !form.isConnected) return;
  const target = form?.querySelector('.problem');
  if (target) {
    target.textContent = error.message;
    target.hidden = false;
  } else if (modal.open) {
    let output = modal.querySelector('[role=alert]');
    if (!output) {
      output = document.createElement('p');
      output.className = 'problem';
      output.setAttribute('role', 'alert');
      modal.append(output);
    }
    output.hidden = false;
    output.textContent = error.message;
  } else notice(error.message);
}
async function api(path, body) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(15000) };
  if (body)
    Object.assign(options, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session?.csrf || '' },
      body: JSON.stringify(body),
    });
  let resp, data;
  try {
    resp = await fetch('/api/' + path, options);
    data = await resp.json();
  } catch {
    throw Error('Could not reach the server. Refresh to check the latest changes.');
  }
  if (!resp.ok) throw Object.assign(Error(data.error || 'Request failed.'), { status: resp.status });
  return data;
}
function show(html) {
  modal.innerHTML = html;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  (modal.querySelector('input:not([type=hidden]),select') || modal.querySelector('button'))?.focus();
}
function resetScreen() {
  ++pageVersion;
  ++requestVersion;
  clearTimeout(searchTimer);
  modal.close();
  modal.replaceChildren();
  users = [];
  app.replaceChildren();
  notice('');
}
function signedOut(error = '') {
  resetScreen();
  session = null;
  key = null;
  history.replaceState(null, '', '/');
  Object.assign(query, { status: '', q: '', sort: 'latest', page: 1 });
  document.title = 'Sign in · Nalika';
  app.innerHTML = view.login(null, false, error);
}
async function start() {
  resetScreen();
  const version = pageVersion;
  const fragment = location.hash.slice(1);
  const previousUser = session?.user?.id;
  try {
    const info = await api('session');
    if (version !== pageVersion) return;
    session = info;
    if (previousUser !== info.user?.id)
      Object.assign(query, { status: '', q: '', sort: 'latest', page: 1 });
    if (fragment.startsWith('join/')) {
      key = fragment.slice(5);
      history.replaceState(null, '', '/');
      try {
        const invitation = await api('invitation', { key });
        if (version !== pageVersion) return;
        document.title = 'Set up account · Nalika';
        app.innerHTML = view.login(invitation, false);
        return;
      } catch (error) {
        key = null;
        if (!info.user) {
          app.innerHTML = view.login(null, info.setup, error.message);
          return;
        }
        notice(error.message);
      }
    }
    if (!info.user) {
      document.title = 'Sign in · Nalika';
      app.innerHTML = view.login(null, info.setup);
      return;
    }
    route = ['orders', 'account', ...(info.grants.admin ? ['team', 'history'] : [])].includes(fragment)
      ? fragment
      : 'orders';
    history.replaceState(null, '', '/#' + route);
    app.innerHTML = view.shell(info, route);
    await loadPage();
    if (version === pageVersion) {
      document.title = ($('h1')?.textContent || 'Workspace') + ' · Nalika';
      $('main').focus({ preventScroll: true });
      scrollTo(0, 0);
    }
  } catch (error) {
    if (version !== pageVersion) return;
    if (error.status === 401) return signedOut(error.message);
    const target = $('main') || app;
    target.innerHTML = `<div class="blank"><p class="problem" role="alert">${view.esc(error.message)}</p><button class="control" data-action="reload">Try again</button></div>`;
  }
}
async function loadPage() {
  const version = pageVersion;
  const main = $('main');
  if (route === 'orders') {
    main.innerHTML = view.orderPage(session);
    $('input[name=q]').value = query.q;
    $('select[name=sort]').value = query.sort;
    await list();
    return;
  }
  const data = await api(route === 'account' ? 'sessions' : route);
  if (version !== pageVersion) return;
  if (route === 'team') {
    users = data.users;
    main.innerHTML = view.team(data, session.user.id);
  }
  if (route === 'account') main.innerHTML = view.account(session.user, data);
  if (route === 'history') main.innerHTML = view.historyPage(data);
}
async function list() {
  const version = ++requestVersion;
  const rows = $('#rows');
  rows.setAttribute('aria-busy', 'true');
  try {
    const data = await api('orders?' + new URLSearchParams(query));
    if (requestVersion !== version || !rows.isConnected) return;
    query.page = data.page;
    const queue = $('.queue');
    const active = queue.contains(document.activeElement);
    queue.innerHTML = view.filters(data.counts, query.status);
    rows.innerHTML = view.rows(data, Boolean(query.q || query.status));
    if (active) queue.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  } finally {
    if (requestVersion === version) rows.removeAttribute('aria-busy');
  }
}
function filter(fields) {
  clearTimeout(searchTimer);
  Object.assign(query, { page: 1 }, fields);
  return list();
}
async function handle(action, id, el) {
  const version = pageVersion;
  switch (action) {
    case 'close':
      return modal.close();
    case 'theme': {
      const root = document.documentElement;
      const dark = root.dataset.bsTheme !== 'dark';
      root.dataset.bsTheme = dark ? 'dark' : 'light';
      el.innerHTML = view.icon(dark ? 'sun' : 'moon-stars');
      try {
        localStorage.setItem('nalika.starter.theme', root.dataset.bsTheme);
      } catch {}
      return;
    }
    case 'logout':
      await api('logout', {});
      signedOut();
      updates?.postMessage('session');
      return;
    case 'refresh':
    case 'reload':
      return start();
    case 'filter':
      return filter({ status: id === 'All' ? '' : id });
    case 'prev':
      return filter({ page: Math.max(1, query.page - 1) });
    case 'next':
      return filter({ page: query.page + 1 });
    case 'clear':
      $('input[name=q]').value = '';
      return filter({ status: '', q: '' });
    case 'create':
      return show(view.create());
    case 'order': {
      const result = await api('orders/' + id);
      if (version === pageVersion) show(view.order(result, session.grants.orders));
      return;
    }
    case 'invite':
      return show(view.invite());
    case 'copy': {
      const field = modal.querySelector('[name=link]');
      try {
        await navigator.clipboard.writeText(field.value);
        el.textContent = 'Copied';
      } catch {
        field.select();
        el.textContent = 'Copy selected text';
      }
      return;
    }
    case 'member':
      return show(view.editMember(users.find((u) => String(u.id) === id)));
    case 'withdraw':
    case 'revoke':
      await api((action === 'withdraw' ? 'invitations/' : 'sessions/') + id, {});
      if (version !== pageVersion) return;
      await loadPage();
      notice(action === 'withdraw' ? 'Invitation revoked.' : 'Session ended.');
      return;
    case 'password':
      return show(view.changePassword());
  }
}
async function submit(form) {
  const version = pageVersion;
  const { form: action, id } = form.dataset;
  const fields = Object.fromEntries(new FormData(form));
  switch (action) {
    case 'login':
    case 'enroll':
    case 'password':
      await api(action, { ...fields, key });
      key = null;
      if (action === 'enroll') history.replaceState(null, '', '/#orders');
      updates?.postMessage('session');
      await start();
      if (action === 'password') notice('Password changed. Other sessions ended.');
      return;
    case 'search':
      return filter(fields);
    case 'create': {
      const total = fields.amount.trim();
      if (!/^\d{1,7}([.]\d{1,2})?$/.test(total)) throw Error('Use a total like 129.95.');
      const result = await api('orders', {
        customer: fields.customer,
        product: fields.product,
        quantity: Number(fields.quantity),
        cents: Math.round(Number(total) * 100),
      });
      if (version !== pageVersion) return;
      modal.close();
      Object.assign(query, { status: '', q: '', page: 1, sort: 'latest' });
      await loadPage();
      notice('ORD-' + result.id + ' created.');
      return;
    }
    case 'status':
      await api('orders/' + id, { status: fields.status, version: Number(fields.version) });
      if (version !== pageVersion) return;
      modal.close();
      if (route === 'orders') await list();
      else await loadPage();
      notice('ORD-' + id + ' updated.');
      return;
    case 'invite': {
      const invitation = await api('invitations', fields);
      if (version !== pageVersion) return;
      show(view.invitationLink(invitation.link));
      await loadPage();
      return;
    }
    case 'member':
      await api('users/' + id, { role: fields.role, enabled: fields.enabled === '1' });
      if (version !== pageVersion) return;
      modal.close();
      await loadPage();
      notice('Access updated.');
      return;
  }
}
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.getAttribute('aria-busy') === 'true') return;
  form.setAttribute('aria-busy', 'true');
  try {
    await submit(form);
  } catch (error) {
    fail(error, form);
  } finally {
    form.removeAttribute('aria-busy');
  }
});
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action],tr[data-row]');
  if (!el || el.disabled) return;
  handle(el.dataset.action || 'order', el.dataset.id || el.dataset.row, el).catch((error) => fail(error));
});
document.addEventListener('input', (e) => {
  if (e.target.name !== 'q') return;
  clearTimeout(searchTimer);
  query.q = e.target.value;
  ++requestVersion;
  searchTimer = setTimeout(() => filter({}).catch((error) => fail(error)), 200);
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'sort') filter({ sort: e.target.value }).catch((error) => fail(error));
  if (e.target.name === 'status')
    modal.querySelector('[data-final]').hidden = e.target.value !== 'Cancelled';
});
$('#skip').addEventListener('click', () => $('main')?.focus());
modal.addEventListener('close', () => {
  if (!modal.open) modal.replaceChildren();
});
window.addEventListener('hashchange', start);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) start();
});
if (updates) updates.onmessage = () => start();
// Session checks never extend the server's idle deadline.
async function recheck() {
  if (document.hidden || !session?.user) return;
  const version = pageVersion;
  try {
    const next = await api('session');
    if (version === pageVersion && next.csrf !== session?.csrf) start();
  } catch {
    if (version === pageVersion) signedOut('Connection lost. Reload to check your session.');
  }
}
document.addEventListener('visibilitychange', recheck);
setInterval(recheck, 60000);
start();
