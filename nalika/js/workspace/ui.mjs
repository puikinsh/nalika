import { db } from './store.mjs?v=4.0.0-alpha.22';
import { day, href } from './model.mjs?v=4.0.0-alpha.22';

export const page = document.body.dataset.workspace;
export const main = document.querySelector('#main-content');
export const modal = document.querySelector('#workspace-dialog');
export let data, activity, q;
export function refresh() {
  ({ data, activity } = db.load());
  q = Object.fromEntries(new URLSearchParams(location.search));
}
export const esc = (s = '') =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const money = (n) => NalikaLocale.money(n);
export const date = (d) => NalikaLocale.date(d);
export const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
export const icon = (name) => (name ? `<i class="bi bi-${name}" aria-hidden="true"></i>` : '');
export const link = (url, text, ico = '', style = '') =>
  `<a href="${esc(url)}" class="${style}">${icon(ico)}${esc(text)}</a>`;
export const go = (url, text, ico = '', primary = false) =>
  link(url, text, ico, 'w-btn' + (primary ? ' w-primary' : ''));
export const button = (action, text, ico = '', id = '', style = '') =>
  `<button type="button" class="w-btn ${style}" data-action="${action}" data-id="${esc(id)}">${icon(ico)}${esc(text)}</button>`;
export const submit = (text) => `<button class="w-btn w-primary" type="submit">${esc(text)}</button>`;
export const tools = (...items) => `<div class="w-tools">${items.join('')}</div>`;
export const heading = (title, sub, actions = '') =>
  `<header class="w-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${tools(actions)}</header>`;
export const panel = (title, body, actions = '', sub = '') =>
  `<section class="w-panel"><div class="w-panel-title"><div><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${tools(actions)}</div>${body}</section>`;
export const grid = (cards, layout = '') => `<div class="w-grid ${layout}">${cards.join('')}</div>`;
export const stats = (rows) =>
  grid(
    rows.map(
      ([label, value, ico, sub, url]) =>
        `<div class="w-stat"><div>${esc(label)}${icon(ico)}</div><strong>${esc(value)}</strong>${url ? link(url, sub) : `<small>${esc(sub)}</small>`}</div>`,
    ),
    'w-four',
  );
export const tag = (text) =>
  `<span class="w-tag ${['Urgent', 'Past due', 'Cancelled', 'Low stock', 'Churned', 'Lost', 'Overdue'].includes(text) ? 'bad' : ['Paid', 'Resolved', 'Active', 'Fulfilled', 'Done', 'Won', 'In stock'].includes(text) ? 'good' : ['Ready', 'Waiting', 'High', 'Due', 'Review'].includes(text) ? 'warm' : ''}">${esc(text)}</span>`;
export const progress = (name, val, detail, url) =>
  `<div class="w-meter"><div>${url ? link(url, name) : esc(name)}<b>${val}%</b></div><progress aria-label="${esc(name)}" max="100" value="${val}"></progress><small>${esc(detail)}</small></div>`;
export const empty = (text = 'No matching records.') => `<p class="w-empty">${esc(text)}</p>`;
export const field = (label, name, value = '', type = 'text', attrs = '') =>
  `<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
export const options = (values, selected) =>
  values
    .map((v) => {
      const [id, text] = Array.isArray(v) ? v : [v, v];
      return `<option value="${esc(id)}" ${id === selected ? 'selected' : ''}>${esc(text)}</option>`;
    })
    .join('');
export const select = (label, name, values, value, attrs = '') =>
  `<label>${esc(label)}<select name="${name}" ${attrs}>${options(values, value)}</select></label>`;
export const form = (action, body, text, id = '', cls = 'w-form') =>
  `<form class="${cls}" data-form="${action}" data-id="${esc(id)}">${body}${submit(text)}</form>`;
export const record = (kind, id) => data[kind].find((r) => r.id === id);
export const customer = (id) => record('customers', id);
export const customerLink = (id) => link(href('customers', id), customer(id).name);
export const state = (c) => (c.end ? 'Churned' : c.trial ? 'Trial' : 'Active');
export const missing = (target, label) =>
  heading(
    'Record unavailable',
    'This record is no longer in the demo.',
    go(target + '.html', 'Back to ' + label, 'arrow-left'),
  );
export const params = (fields, base = q) => {
  const query = new URLSearchParams(base);
  for (const [key, value] of Object.entries(fields)) {
    if (value == null || value === '') query.delete(key);
    else query.set(key, value);
  }
  return page + '.html' + (query.size ? '?' + query : '');
};
export const range = () => ([7, 14, 30, 45, 90].includes(+q.days) ? +q.days : 30);
export const rangeSelect = () =>
  select(
    'Date range',
    'days',
    [7, 14, 30, 45, 90].map((n) => [String(n), 'Last ' + n + ' days']),
    String(range()),
    'data-query',
  );
export function show(title, contents) {
  modal.innerHTML = `<div class="w-head"><h2 id="modal-title">${esc(title)}</h2>${button('close', 'Close', 'x-lg')}</div>${contents}`;
  if (!modal.open) modal.showModal();
  modal.querySelector('input:not([type=hidden]), textarea, select')?.focus();
}
export function flash(text) {
  const box = document.querySelector('#workspace-status');
  box.textContent = text;
  clearTimeout(flash.timeout);
  flash.timeout = setTimeout(() => (box.textContent = ''), 3600);
}
export function download(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  a.download = name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const dateField = (label, name, d = day()) =>
  NalikaLocale.lang === 'en'
    ? field(label, name, d, 'date', 'required min="2000-01-01" max="2099-12-31"')
    : `<label>${esc(label)}<span class="nk-date"><input name="${esc(name)}" type="date" value="${esc(d)}" required min="2000-01-01" max="2099-12-31"><span class="nk-date-value" aria-hidden="true">${date(d)}</span>${icon('calendar3')}</span></label>`;
export const filtered = (rows, text) =>
  rows.filter((r) =>
    Object.values(r)
      .join(' ')
      .toLowerCase()
      .includes((text || '').trim().toLowerCase()),
  );
