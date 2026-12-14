import { activeExample, examplePrefix } from './examples.mjs?v=4.0.0-alpha.23';
// Policy and sample directory shared by the workspace and the loopback example.
// These presets simulate access. The browser does not authenticate a user.
export const roles = ['Admin', 'Support', 'Billing', 'Member', 'Viewer'];
export const editable = roles.slice(1, -1);
export const capabilities = {
  browse: 'View records and export reports',
  tickets: 'Manage tickets and open or decline returns',
  billing: 'Manage plans, invoices and return credits',
  sales: 'Edit accounts, deals and follow-ups',
  orders: 'Process orders, receive returns and adjust stock',
  projects: 'Create and update tasks',
  sessions: 'Sign out other sample sessions',
  admin: 'Manage team, roles and workspace data',
};
export const flexible = ['tickets', 'billing', 'sales', 'orders', 'projects'];
export const presets = {
  Support: ['tickets'],
  Billing: ['billing'],
  Member: ['sales', 'orders', 'projects'],
};
export const previewKey = activeExample
  ? examplePrefix(activeExample.key) + 'role'
  : 'nalika.demo.previewRole';
let memoryRole = 'Admin';
export function previewRole() {
  let role;
  try {
    role = sessionStorage.getItem(previewKey);
  } catch {
    return memoryRole;
  }
  return roles.includes(role) ? role : 'Admin';
}
export function switchRole(role) {
  if (!roles.includes(role)) throw Error('Choose a listed role.');
  memoryRole = role;
  try {
    if (role === 'Admin') sessionStorage.removeItem(previewKey);
    else sessionStorage.setItem(previewKey, role);
  } catch {
    /* In-memory preview until the page closes. */
  }
}
export function can(role, ability, data) {
  if (!roles.includes(role) || !Object.hasOwn(capabilities, ability)) return false;
  if (role === 'Admin' || ability === 'browse') return true;
  if (role === 'Viewer' || ability === 'admin') return false;
  if (ability === 'sessions') return true;
  const grants = data?.access?.find((r) => r.id === role)?.grants || presets[role];
  return flexible.includes(ability) && grants.includes(ability);
}
export function requireAccess(role, ability, data) {
  if (!can(role, ability, data)) throw Error('This action is unavailable in the ' + role + ' preview.');
}
export function permission(kind, fields = {}) {
  if (kind === 'customers') return 'owner' in fields ? 'sales' : 'billing';
  if (kind === 'access' && fields.ended) return 'sessions';
  return {
    orders: 'orders',
    inventory: 'orders',
    invoices: 'billing',
    tickets: 'tickets',
    deals: 'sales',
    followups: 'sales',
    tasks: 'projects',
    team: 'admin',
    access: 'admin',
  }[kind];
}
const hour = 3600000,
  week = 168 * hour;
export const currentId = 'ME';
export const devices = [
  { id: 'here', name: 'This browser', device: 'Current session', icon: 'laptop', ago: 0 },
  { id: 'phone', name: 'Safari on iPhone', device: 'Riga, Latvia', icon: 'phone', ago: 2 },
  { id: 'office', name: 'Chrome on macOS', device: 'Stockholm, Sweden', icon: 'laptop', ago: 26 },
  { id: 'tablet', name: 'Safari on iPad', device: 'Berlin, Germany', icon: 'tablet', ago: 76 },
];
export function seedAccess(data, anchor) {
  data.access = [
    ...editable.map((role) => ({ id: role, name: role + ' permissions', grants: [...presets[role]] })),
    { id: 'DEVICES', name: 'Account sessions', ended: {} },
  ];
  data.team.forEach((m, i) => {
    m.email = m.name.replace(' ', '.').toLowerCase() + '@example.com';
    m.seen = anchor - [0.1, 1, 3, 23][i] * hour;
  });
  data.team.unshift({
    id: currentId,
    name: 'Aigars Silkalns',
    email: 'aigars@example.com',
    role: 'Admin',
    status: 'Active',
  });
  data.team.push({
    id: 'USR-4',
    name: 'Imani Hall',
    email: 'imani.hall@example.com',
    role: 'Viewer',
    status: 'Suspended',
    seen: anchor - 160 * hour,
  });
  data.accessLog = [];
  for (const [id, email, role, age, revoked] of [
    ['INV-104', 'noah.lynn@example.com', 'Support', 3, false],
    ['INV-103', 'mila.park@example.com', 'Member', 29, false],
    ['INV-102', 'taylor.reed@example.com', 'Billing', 187, false],
    ['INV-101', 'alex.hayes@example.com', 'Viewer', 215, true],
  ]) {
    const created = anchor - age * hour;
    data.team.push({
      id,
      name: email,
      email,
      role,
      created,
      expires: created + week,
      status: revoked ? 'Revoked' : 'Pending',
    });
    data.accessLog.push({
      id,
      category: 'Invitations',
      title: 'Created ' + role + ' invitation',
      time: created,
      actor: 'Avery Chen',
    });
    if (revoked)
      data.accessLog.push({
        id,
        category: 'Invitations',
        title: 'Revoked invitation',
        time: created + hour * 4,
        actor: 'Avery Chen',
      });
  }
  data.accessLog.push({
    id: 'USR-4',
    category: 'Members',
    title: 'Suspended access',
    time: anchor - 136 * hour,
    actor: 'Avery Chen',
  });
  data.accessStart = anchor;
}
export function applyAccessEvent(data, record, event) {
  if (event.kind !== 'team' && event.kind !== 'access') return;
  // Preserve invites created by the original, unversioned invitation form.
  if (record.status === 'Invited')
    Object.assign(record, {
      email: record.name,
      created: event.time,
      expires: event.time + week,
      status: 'Pending',
    });
  const category =
    event.category ||
    (event.kind === 'team' ? 'Invitations' : event.id === 'DEVICES' ? 'Sessions' : 'Permissions');
  record.revision = event.revision || event.time;
  data.accessLog.unshift({
    id: record.id,
    title: event.title,
    time: event.time,
    category,
    actor: event.actor || 'Aigars Silkalns',
  });
}
export function invitationState(row, now = Date.now()) {
  if (row.accepted) return 'Accepted';
  if (row.status === 'Pending' && row.expires <= now) return 'Expired';
  return row.status;
}
export const isMember = (r) => ['Active', 'Suspended'].includes(r.status);
export const assignees = (data) => data.team.filter((r) => r.status === 'Active').map((r) => r.name);
export const historyFor = (data, id) =>
  data.accessLog.filter((e) => !id || id === e.id).sort((a, b) => b.time - a.time);
export function findRecord(data, id) {
  return [...data.team, ...data.access].find((row) => row.id === id);
}
function assert(condition, message = 'The record changed. Close this window and review it again.') {
  if (!condition) throw Error(message);
}
// Resolve the record again before committing a draft held in a drawer or dialog.
export function updateAccess(db, op, request = {}, now = Date.now()) {
  const { data } = db.load();
  const role = previewRole();
  requireAccess(role, op === 'end' ? 'sessions' : 'admin', data);
  const { id, version, fields = {} } = request;
  const row = findRecord(data, id);
  const meta = { actor: 'Aigars Silkalns', revision: crypto.randomUUID() };
  function save(category, patch, title, key = id, create = false) {
    const kind = ['Permissions', 'Sessions'].includes(category) ? 'access' : 'team';
    db.change(kind, key, patch, title, create, { ...meta, category });
    return { id: key, title };
  }
  if (op === 'invite') {
    const email = (fields.email || '').trim().toLowerCase();
    assert(email.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Use a complete sample address.');
    assert(roles.includes(fields.role), 'Choose a role.');
    assert(
      !data.team.some((r) => r.email?.toLowerCase() === email),
      'This address already exists. Review the member or renew the existing invitation.',
    );
    return save(
      'Invitations',
      { name: email, email, role: fields.role, status: 'Pending', created: now, expires: now + week },
      'Created ' + fields.role + ' invitation',
      'INV-' + crypto.randomUUID(),
      true,
    );
  }
  assert(row && String(row.revision || '') === String(version || ''));
  if (op === 'rules') {
    assert(editable.includes(id), 'This role has fixed permissions.');
    const grants = flexible.filter((k) => fields[k] === 'on');
    const changed = flexible.filter((k) => grants.includes(k) !== row.grants.includes(k));
    assert(changed.length, 'Choose a permission to change.');
    const diff = changed.map(
      (k) =>
        (grants.includes(k) ? 'Granted permission to ' : 'Removed permission to ') +
        capabilities[k].toLowerCase(),
    );
    return save('Permissions', { grants }, diff.join(' · '));
  }
  if (op === 'end') {
    assert(id === 'DEVICES');
    const others = devices
      .slice(1)
      .filter((d) => !row.ended[d.id] && (fields.device === 'others' || fields.device === d.id));
    assert(others.length > 0, 'Choose another active session.');
    const ended = { ...row.ended };
    for (const device of others) ended[device.id] = now;
    return save('Sessions', { ended }, 'Signed out ' + others.map((d) => d.name).join(', '));
  }
  assert(id !== currentId && data.team.includes(row), 'Your administrator account is protected.');
  if (op === 'role') {
    assert(
      isMember(row) && roles.includes(fields.role) && row.role !== fields.role,
      'Choose a different role.',
    );
    return save('Members', { role: fields.role }, 'Changed role from ' + row.role + ' to ' + fields.role);
  }
  if (op === 'suspend' || op === 'restore') {
    assert(row.status === (op === 'suspend' ? 'Active' : 'Suspended'));
    return save(
      'Members',
      { status: op === 'suspend' ? 'Suspended' : 'Active' },
      op === 'suspend' ? 'Suspended access' : 'Restored access',
    );
  }
  const state = invitationState(row, now);
  if (op === 'renew') {
    assert(['Pending', 'Expired', 'Revoked'].includes(state));
    return save(
      'Invitations',
      { status: 'Pending', expires: now + week },
      state === 'Pending'
        ? 'Reset invitation expiry to seven days'
        : 'Renewed ' + state.toLowerCase() + ' invitation',
    );
  }
  assert(
    state === 'Pending',
    'Only pending invitations can be accepted or revoked. Review this invitation again.',
  );
  if (op === 'revoke') return save('Invitations', { status: 'Revoked' }, 'Revoked invitation');
  if (op === 'accept') {
    const name = (fields.name || '').trim().replace(/\s+/g, ' ');
    assert(name && name.length <= 52 && name.toLowerCase() !== 'unassigned', 'Choose a display name.');
    assert(
      !data.team.some((r) => isMember(r) && r.name.toLowerCase() === name.toLowerCase()),
      'This display name is already in use.',
    );
    return save(
      'Invitations',
      { name, status: 'Active', accepted: now, invitedRole: row.role },
      'Accepted invitation as ' + row.role,
    );
  }
  throw Error('Unknown team action.');
}
