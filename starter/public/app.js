import * as ops from './operations.js';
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
const fresh = () => ({ status: '', q: '', sort: 'latest', page: 1 });
let query = fresh();
let queues = {};
let modalVersion = 0;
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
  const control = [...modal.querySelectorAll('input:not([type=hidden]),select')].find(
    (el) => el.getClientRects().length,
  );
  (control || modal.querySelector('button'))?.focus({ preventScroll: true });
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
  const demo = !!session?.demoId;
  resetScreen();
  session = null;
  key = null;
  history.replaceState(null, '', '/');
  queues = {};
  query = fresh();
  document.title = 'Sign in · Nalika';
  if (demo) return start(error);
  app.innerHTML = view.login(null, false, error);
}
async function start(signInMessage = '') {
  resetScreen();
  const version = pageVersion;
  const fragment = location.hash.slice(1);
  const previousUser = session?.user?.id;
  try {
    const info = await api('session');
    if (version !== pageVersion) return;
    session = info;
    if (previousUser !== info.user?.id) queues = {};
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
          app.innerHTML = view.login(null, info.setup, error.message, info.demo);
          return;
        }
        notice(error.message);
      }
    }
    if (!info.user) {
      document.title = 'Sign in · Nalika';
      app.innerHTML = view.login(null, info.setup, signInMessage, info.demo);
      return;
    }
    route =
      Object.hasOwn(view.sections, fragment) &&
      (info.grants.admin || !['team', 'history'].includes(fragment))
        ? fragment
        : 'orders';
    query = queues[route] ??= fresh();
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
  if (route === 'orders' || ops.isQueue(route)) {
    main.innerHTML = route === 'orders' ? view.orderPage(session) : ops.page(route, session.grants);
    $('input[name=q]').value = query.q;
    if (route === 'orders') $('select[name=sort]').value = query.sort;
    await list();
    return;
  }
  const data = await api(route === 'account' ? 'sessions' : route);
  if (version !== pageVersion) return;
  if (route === 'team') {
    users = data.users;
    main.innerHTML = view.team(data, session.user.id, session.demoId, session.hosted);
  }
  if (route === 'account')
    main.innerHTML = view.account(session.user, data, session.demoId, session.hosted);
  if (route === 'history') main.innerHTML = view.historyPage(data);
}
async function list() {
  const version = ++requestVersion;
  const rows = $('#rows');
  rows.setAttribute('aria-busy', 'true');
  try {
    const data = await api(route + '?' + new URLSearchParams(query));
    if (requestVersion !== version || !rows.isConnected) return;
    query.page = data.page;
    const queue = $('.queue,.pills');
    const active = queue.contains(document.activeElement);
    queue.innerHTML =
      route === 'orders' ? view.filters(data.counts, query.status) : ops.pills(data.counts, query.status);
    const filtered = Boolean(query.q || query.status);
    rows.innerHTML = route === 'orders' ? view.rows(data, filtered) : ops.list(route, data, filtered);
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
  const dialogRequest = ++modalVersion;
  switch (action) {
    case 'create':
    case 'customer-order': {
      const catalog = await api('catalog');
      if (version === pageVersion && dialogRequest === modalVersion) {
        show(view.create(catalog));
        if (action === 'customer-order') {
          modal.querySelector('[name=customer]').value = catalog.customers.find(
            (c) => c.id === Number(id),
          ).name;
          modal.querySelector('[name=product]').focus();
        }
      }
      return;
    }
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
    case 'order': {
      const result = await api('orders/' + id);
      if (version === pageVersion && dialogRequest === modalVersion)
        show(view.order(result, session.grants.orders, ops.related(result, session.grants.orders)));
      return;
    }
    case 'invite':
      return show(view.invite());
    case 'restore-credentials': {
      const form = $('form[data-form=login]');
      form.elements.email.value = session.demo.email;
      form.elements.password.value = session.demo.password;
      form.querySelector('.problem').hidden = true;
      el.hidden = true;
      form.querySelector('[type=submit]').focus();
      return;
    }
    case 'copy-credential': {
      const row = el.closest('.demo-value');
      const field = row.querySelector('[data-credential]');
      const feedback = row.querySelector('.copy-feedback');
      clearTimeout(el.copyTimer);
      try {
        await navigator.clipboard.writeText(field.textContent);
        el.innerHTML = view.icon('check-lg');
        feedback.textContent = ' · Copied';
      } catch {
        el.innerHTML = view.icon('copy');
        window.getSelection()?.selectAllChildren(field);
        feedback.textContent = ' · Use Copy';
      }
      el.copyTimer = setTimeout(() => {
        el.innerHTML = view.icon('copy');
        feedback.textContent = '';
      }, 2400);
      return;
    }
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
    default: {
      const html = await ops.render(action, id, api, session.grants);
      if (html && version === pageVersion && dialogRequest === modalVersion) show(html);
    }
  }
}
async function submit(form) {
  const version = pageVersion;
  const { form: action, id } = form.dataset;
  const fields = Object.fromEntries(new FormData(form));
  switch (action) {
    case 'lookup':
      return handle('request-return', ops.orderNumber(fields.orderId) + ':');
    case 'operation': {
      const saved = await ops.save(form, fields, api);
      if (version !== pageVersion) return;
      const refresh = form.isConnected;
      if (refresh) await handle(saved.kind, saved.id);
      const refreshed = modal.querySelector('.modal-top');
      if (version === pageVersion) {
        if (route === 'orders' || ops.isQueue(route)) await list();
        else await loadPage();
        if (refresh && modal.open && refreshed?.isConnected) {
          const status = document.createElement('p');
          status.className = 'saved';
          status.setAttribute('role', 'status');
          status.textContent = 'Saved';
          modal.querySelector('.modal-top').after(status);
        }
      }
      return;
    }
    case 'login':
      if (
        session.demo?.hosted &&
        (fields.email !== session.demo.email || fields.password !== session.demo.password)
      )
        throw Error('Use Restore to sign in with the demo credentials.');
    // fall through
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
      if (route !== 'orders') {
        if (form.isConnected) await handle('order', result.id);
        if (version === pageVersion) await loadPage();
        return;
      }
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
    // A restart replaces the demo account. Refresh stale values without retrying sign-in.
    if (error.status === 401 && form.isConnected && form.dataset.form === 'login' && session?.demo) {
      const latest = await api('session').catch(() => null);
      if (form.isConnected && latest?.demo && latest.demo.password !== session.demo.password) {
        return start('The demo restarted. Sign in with the updated details below.');
      }
    }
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
  const restore = $('[data-action=restore-credentials]');
  if (restore && session?.demo && e.target.form?.dataset.form === 'login') {
    const { email, password } = e.target.form.elements;
    restore.hidden = email.value === session.demo.email && password.value === session.demo.password;
  }
  if (e.target.name !== 'q') return;
  clearTimeout(searchTimer);
  query.q = e.target.value;
  ++requestVersion;
  searchTimer = setTimeout(() => filter({}).catch((error) => fail(error)), 200);
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'sort') filter({ sort: e.target.value }).catch((error) => fail(error));
  if (e.target.name === 'status' && modal.querySelector('[data-final]'))
    modal.querySelector('[data-final]').hidden = e.target.value !== 'Cancelled';
});
$('#skip').addEventListener('click', () => $('main')?.focus());
modal.addEventListener('close', () => {
  if (!modal.open) {
    ++modalVersion;
    modal.replaceChildren();
  }
});
window.addEventListener('hashchange', () => start());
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
