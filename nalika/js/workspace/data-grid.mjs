import { previewRole, permission, can, requireAccess, assignees } from './access-model.mjs?v=4.0.0-alpha.23';
import { db } from './store.mjs?v=4.0.0-alpha.23';
import { href } from './model.mjs?v=4.0.0-alpha.23';
import {
  choices,
  gridColumns,
  title,
  sizes,
  filterKey,
  visible,
  workspaceRows,
  matchingRows,
  targets,
} from './grid-model.mjs?v=4.0.0-alpha.23';
import { connected, orderDemo } from './grid-source.mjs?v=4.0.0-alpha.23';
import {
  data,
  page,
  q,
  esc,
  link,
  params,
  tag,
  customerLink,
  date,
  money,
  field,
  select,
  form,
  tools,
  button,
  options,
  download,
  show,
  icon,
  flash,
  modal,
  main,
} from './ui.mjs?v=4.0.0-alpha.23';

const kind = { orders: 'orders', customers: 'customers', support: 'tickets' }[page];
const schema = gridColumns[kind];
const local = kind && connected(kind);
const isDemo = () => kind === 'orders' && q.source === 'demo';
const noun = { orders: 'orders', customers: 'customers', tickets: 'tickets' }[kind];
const count = (n) => NalikaLocale.number(n);
const gridButton = (action, text, ico = '', style = '') =>
  `<button type="button" class="w-btn ${style}" data-grid="${action}">${icon(ico)}${text}</button>`;
const views = () => db.read('views.' + page, []);
export const restoreView = (i) => params(views()[i]?.query || {}, {});
export const removeView = (i) =>
  db.save(
    'views.' + page,
    views().filter((_, j) => j !== +i),
  );
export const hideFields = (fields) =>
  schema
    .slice(1)
    .filter((k) => !fields[k])
    .join(',');
export function saveView(name) {
  if (!name.trim()) throw Error('Enter a view name.');
  const list = views().filter((v) => v.name !== name.trim());
  db.save('views.' + page, [...list, { name: name.trim(), query: { ...q, p: '' } }]);
}

let current,
  source,
  controller,
  review,
  busy = false,
  scope,
  navigate,
  render,
  jump = false;
const bulkPermission = () => permission(kind, { owner: '' });
const canEdit = () => can(previewRole(), bulkPermission(), data);
const selected = new Set();
let all = false;
function clear() {
  selected.clear();
  all = false;
}
const includes = (id) => selected.has(id) !== all;
const selection = () => ({ all, ids: [...selected] });
const selectionCount = () => (all ? Math.max(0, current.total - selected.size) : selected.size);
function toggle(id, checked) {
  if (checked !== all) selected.add(id);
  else selected.delete(id);
}
function rowCell(r, k) {
  if (k === schema[0]) {
    const lead = isDemo()
      ? `<button class="dg-link" type="button" data-details="${esc(r.id)}">${esc(r[k])}</button>`
      : link(href(kind, r.id), r[k]);
    const sub =
      k === 'id' ? '' : `<small>${esc(r.id)}${kind === 'tickets' ? ' · ' + esc(r.company) : ''}</small>`;
    return lead + sub;
  }
  if (k === 'customer') return isDemo() ? esc(r.company) : customerLink(r.customer);
  if (k === 'priority' || k === 'status') return tag(r[k]);
  if (['start', 'end', 'date'].includes(k)) return date(r[k]);
  if (k === 'total') return money(r.total);
  return esc(r[k]);
}

const checkPage = '<input type="checkbox" data-page-check aria-label="Select this page">';
const position = (i, text, ico = '') => link(params({ p: i === 1 ? '' : i }), text, ico, 'w-btn');
function pager({ page: n, pages, size, start, rows, total }) {
  const from = Math.max(1, Math.min(n - 1, pages - 2));
  const digits = Array.from({ length: Math.min(pages, 3) }, (_, i) => from + i)
    .map((i) => (i === n ? `<span aria-current="page">${i}</span>` : position(i, i)))
    .join('');
  const positionControl =
    pages > 7
      ? `<form class="dg-jump">
    <label>Page<input type="number" min="1" max="${pages}" required value="${n}" inputmode="numeric" name="p"> of ${count(pages)}</label>
    <button class="w-btn" type="submit">Go</button>
  </form>`
      : `<div class="dg-numbers">${digits}</div><span class="dg-current">${n} / ${pages}</span>`;
  return `<footer class="dg-pager">
    <label>Rows per page<select data-size>${options(sizes.map(String), String(size))}</select></label>
    <span>${total ? count(start + 1) : 0}–${count(start + rows.length)} of ${count(total)}</span>
    <nav aria-label="Table pages">
      ${n > 1 ? position(n - 1, 'Previous', 'chevron-left') : ''}
      ${positionControl}
      ${n < pages ? position(n + 1, 'Next', 'chevron-right') : ''}
    </nav>
  </footer>`;
}
function records(result) {
  if (!result.total)
    return `<div class="dg-empty">${icon('search')}<h3>No matching ${noun}</h3>
    <p>Try a different search or remove a filter.</p>${gridButton('reset-filters', 'Clear filters')}</div>`;
  const keys = visible(kind, q);
  const headers = keys
    .map((k) => {
      const active = q.sort === k,
        desc = active && q.dir === 'desc';
      return `<th scope="col" data-key="${k}" ${active ? 'aria-sort="' + (desc ? 'descending' : 'ascending') + '"' : ''}>
      ${link(params({ sort: k, dir: active && !desc ? 'desc' : 'asc', p: '' }), title(kind, k), active ? (desc ? 'arrow-down' : 'arrow-up') : 'arrow-down-up')}</th>`;
    })
    .join('');
  const sortOptions = keys.flatMap((k) =>
    [
      ['asc', '↑'],
      ['desc', '↓'],
    ].map(([d, arrow]) => [k + '.' + d, title(kind, k) + ' ' + arrow]),
  );
  return `<div class="dg-mobile">
    <label>${checkPage} Select page</label>
    <select aria-label="Sort records" data-sort>${options([['', 'Sort by'], ...sortOptions], q.sort + '.' + (q.dir === 'desc' ? 'desc' : 'asc'))}</select>
  </div>
  <div class="w-scroll dg-scroll" tabindex="0" role="region" aria-label="${noun} results">
    <table aria-label="${noun}">
      <thead><tr><th scope="col" class="dg-check">${checkPage}</th>${headers}</tr></thead>
      <tbody>${result.rows
        .map(
          (row) => `<tr>
        <td class="dg-check"><input type="checkbox" data-row="${esc(row.id)}" aria-label="Select ${esc(row.id)}"></td>
        ${keys.map((k) => `<td data-label="${title(kind, k)}" data-key="${k}"><div>${rowCell(row, k)}</div></td>`).join('')}
      </tr>`,
        )
        .join('')}</tbody>
    </table>
  </div>${pager(result)}`;
}

function viewTools() {
  const saved = views();
  return tools(
    saved.length
      ? `<select id="w-views" aria-label="Saved views"><option value="">Saved views</option>${options(saved.map((v, i) => [i, v.name]))}</select>` +
          button('delete-view', 'Manage')
      : '',
    button('save-view', 'Save view', 'bookmark'),
    button('columns', 'Columns', 'layout-three-columns'),
    gridButton('export', 'Export CSV', 'download', 'w-primary'),
  );
}
export function localizedFilters(values) {
  if (!schema || NalikaLocale.lang === 'en') return values;
  const rows = workspaceRows(data, kind);
  for (const field of ['search', ...schema]) {
    if (!values[field] || choices.includes(field)) continue;
    const keys = field === 'search' ? schema : [field];
    const candidates = [
      ...new Set(rows.flatMap((row) => keys.map((key) => row[key])).filter((v) => typeof v === 'string')),
    ];
    values[field] = NalikaLocale.canonical(values[field], candidates);
  }
  return values;
}
function filters() {
  const records = workspaceRows(data, kind);
  const primary = schema.filter((k) => choices.includes(k));
  const secondary = schema.filter((k) => !choices.includes(k));
  const filter = (k) => {
    const items = new Set(records.map((r) => r[k]));
    if (q[k]) items.add(q[k]);
    return select(title(kind, k), k, [['', 'All'], ...items], q[k], 'data-query');
  };
  return `<form class="w-filter dg-filters" data-form="filter">
    ${field('Search ' + noun, 'search', NalikaLocale.t(q.search), 'search', 'placeholder="Name, ID or keyword"')}
    ${primary.map(filter).join('')}
    <button class="w-btn" type="submit">${icon('search')}Apply filters</button>
    <details ${secondary.some((k) => q[k]) ? 'open' : ''}><summary>${icon('sliders')}Column filters</summary>
      <div class="w-filter">${secondary.map((k) => field(title(kind, k), k, q[k])).join('')}</div>
    </details>
    ${gridButton('reset-filters', 'Clear filters', 'arrow-counterclockwise', 'dg-clear')}
    ${q.open && kind === 'tickets' ? '<span class="w-tag">Unresolved only</span>' : ''}
  </form>`;
}
export function dataTable() {
  if (scope !== filterKey(kind, q)) {
    scope = filterKey(kind, q);
    clear();
  }
  const demo = isDemo();
  // A record can leave the filter after an edit in another workspace tab.
  if (!demo && selected.size) {
    const matches = new Set(matchingRows(kind, workspaceRows(data, kind), q).map((r) => r.id));
    for (const id of selected) if (!matches.has(id)) selected.delete(id);
  }
  const tabs =
    kind === 'orders'
      ? `<div class="dg-source" role="group" aria-label="Order source">
    <button type="button" data-grid="workspace" aria-pressed="${!demo}">Workspace</button>
    <button type="button" data-grid="demo" aria-pressed="${demo}">10K demo</button></div>`
      : '';
  return `<section class="w-panel dg" aria-label="${noun}">
    <div class="w-between dg-head"><div class="dg-total">${tabs}<span id="dg-count" aria-live="polite"></span></div>${viewTools()}</div>
    ${
      demo
        ? `<div class="dg-note"><span>${icon('database')} <strong id="dg-mode">Demo</strong> · Separate sample orders. Workspace data stays unchanged.</span>
      ${canEdit() ? gridButton('ask-reset', 'Reset sample', 'arrow-counterclockwise') : ''}</div>`
        : ''
    }
    ${filters()}
    <div id="dg-bar" hidden></div>
    <div id="dg-content" aria-busy="true"><p class="dg-loading" role="status">Loading ${noun}…</p></div>
  </section>`;
}
const el = (id) => document.getElementById(id);
function paintSelection() {
  const n = selectionCount();
  const checked = current.rows.filter((row) => includes(row.id)).length;
  for (const input of main.querySelectorAll('[data-page-check]')) {
    input.checked = checked > 0 && checked === current.rows.length;
    input.indeterminate = checked > 0 && checked < current.rows.length;
  }
  for (const box of main.querySelectorAll('[data-row]')) {
    box.checked = includes(box.dataset.row);
    box.closest('tr').classList.toggle('dg-picked', box.checked);
  }
  const bar = el('dg-bar');
  if (!n) clear();
  bar.hidden = n === 0;
  bar.innerHTML = !n
    ? ''
    : `<div class="dg-picked-count"><strong role="status">${count(n)} selected</strong>
    ${n < current.total ? gridButton('select-all', 'Select all ' + count(current.total) + ' results') : '<span>All matching results</span>'}</div>
    ${tools(
      gridButton('clear', 'Clear'),
      gridButton('export-picked', 'Export selected', 'download'),
      canEdit()
        ? gridButton(
            'review',
            kind === 'orders' ? 'Update status' : kind === 'tickets' ? 'Assign tickets' : 'Change owner',
            'pencil',
            'w-primary',
          )
        : '',
    )}`;
}
function loaded(result) {
  current = result;
  el('dg-count').textContent = count(result.total) + ' ' + (result.total === 1 ? noun.slice(0, -1) : noun);
  el('dg-content').innerHTML = records(result);
  el('dg-content').setAttribute('aria-busy', 'false');
  if (isDemo()) el('dg-mode').textContent = source.label;
  if (jump) {
    jump = false;
    const table = main.querySelector('.dg-scroll');
    table?.focus({ preventScroll: true });
    el('dg-content').scrollIntoView({ block: 'start' });
  }
  main.querySelector('[data-grid=export]').disabled = !result.total;
  paintSelection();
}
async function loadTable() {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  current = null;
  const panel = el('dg-content');
  if (!panel) return;
  main.querySelector('[data-grid=export]').disabled = true;
  const query = { ...q };
  try {
    if (!isDemo()) {
      source = local;
      loaded(source.request({ op: 'page', q: query }));
      return;
    }
    const remote = await orderDemo();
    if (signal.aborted) return;
    const result = await remote.request({ op: 'page', q: query }, signal);
    if (signal.aborted) return;
    source = remote;
    loaded(result);
  } catch (e) {
    if (signal.aborted) return;
    panel.setAttribute('aria-busy', 'false');
    panel.innerHTML = `<div class="dg-empty"><h3>Could not load ${noun}</h3><p role="alert">${esc(e.message)}</p>${gridButton('retry', 'Try again')}</div>`;
  }
}

export function tableAction(action) {
  if (action === 'columns')
    show(
      'Visible columns',
      form(
        'columns',
        schema
          .slice(1)
          .map(
            (k) =>
              `<label class="w-check"><input type="checkbox" name="${k}" ${visible(kind, q).includes(k) ? 'checked' : ''}>${title(kind, k)}</label>`,
          )
          .join(''),
        'Apply columns',
      ),
    );
  if (action === 'save-view')
    show(
      'Save this view',
      form(
        'save-view',
        field('View name', 'name', '', 'text', 'required maxlength="45"') +
          '<p>Saves filters, sorting, columns, source and page size. Reuse a name to replace that view.</p>',
        'Save view',
      ),
    );
  if (action === 'delete-view')
    show(
      'Manage views',
      form(
        'delete-view',
        select(
          'Remove saved view',
          'view',
          views().map((v, i) => [i, v.name]),
          undefined,
          'translate="no"',
        ),
        'Remove view',
      ),
    );
}

const rules = {
  orders: 'Only processing orders can become ready. Only ready orders can be fulfilled.',
  customers: 'Churned customers and accounts already assigned to this owner are skipped.',
  tickets: 'Resolved tickets and tickets already assigned to this teammate are skipped.',
};
function openReview() {
  const order = kind === 'orders';
  const values = kind === 'orders' ? targets(kind) : assignees(data);
  const preferred =
    order &&
    (q.status === 'Ready' || (!q.status && current.rows.some((r) => includes(r.id) && r.status === 'Ready')))
      ? 'Fulfilled'
      : values[0];
  show(
    order ? 'Update order status' : kind === 'tickets' ? 'Assign tickets' : 'Change account owner',
    `<div class="w-stack dg-review">
    <p>${count(selectionCount())} selected ${selectionCount() === 1 ? noun.slice(0, -1) : noun} · ${source.label}</p>
    ${select(order ? 'New status' : 'Assign to', 'target', values, preferred, 'data-target')}
    <p>${rules[kind]}</p><div id="dg-review-result" aria-live="polite"></div>
  </div>`,
  );
  refreshReview();
}
async function refreshReview() {
  const box = el('dg-review-result');
  const attempt = { source };
  review = attempt;
  box.innerHTML = '<p>Checking eligibility…</p>';
  try {
    const target = modal.querySelector('[data-target]').value;
    const result = await source.request({ op: 'preview', q, selection: selection(), target });
    if (review !== attempt || !box.isConnected) return;
    const note = box.closest('.dg-review').querySelector('p');
    note.textContent =
      count(result.count) +
      ' selected ' +
      (result.count === 1 ? noun.slice(0, -1) : noun) +
      ' · ' +
      attempt.source.label;
    Object.assign(attempt, result, { updated: 0, offset: 0, failures: [] });
    box.innerHTML = `<div class="dg-summary"><span><b>${count(result.eligible)}</b> Eligible</span><span><b>${count(result.skipped)}</b> Skipped</span></div>
      ${
        result.eligible
          ? `<p>${result.examples.map(esc).join(', ')}${result.eligible > 3 ? ' and ' + count(result.eligible - 3) + ' more' : ''}</p>
      ${gridButton('apply', 'Update ' + count(result.eligible) + (result.eligible === 1 ? ' record' : ' records'), 'check-lg', 'w-primary')}`
          : '<p>No eligible records. Choose another change or adjust the selection.</p>'
      }`;
  } catch (e) {
    if (review === attempt)
      box.innerHTML = `<p role="alert">${esc(e.message)}</p>${gridButton('preview', 'Try again')}`;
  }
}
async function commitReview() {
  const batch = review;
  if (busy || !batch?.token || batch.offset >= batch.eligible) return;
  busy = true;
  batch.started = true;
  const target = modal.querySelector('[data-target]');
  target.disabled = true;
  const close = modal.querySelector('[data-action=close]');
  close.disabled = true;
  const box = el('dg-review-result');
  try {
    while (batch.offset < batch.eligible) {
      box.innerHTML = `<p>Updating ${count(batch.offset)} of ${count(batch.eligible)}…</p><progress value="${batch.offset}" max="${batch.eligible}" aria-label="Batch progress"></progress>`;
      requireAccess(previewRole(), bulkPermission(), db.load().data);
      const result = await batch.source.request({ op: 'apply', token: batch.token, offset: batch.offset });
      batch.offset = result.next;
      batch.updated += result.updated;
      batch.failures.push(...result.failures);
      if (batch.offset < batch.eligible) await new Promise((resolve) => setTimeout(resolve, 16));
    }
    clear();
    render();
    show(
      'Update complete',
      `<div class="w-stack dg-review">
      <p role="status"><strong>${count(batch.updated)} updated</strong> · ${count(batch.skipped)} skipped · ${count(batch.failures.length)} failed</p>
      ${batch.failures.length ? `<div class="dg-failures">${batch.failures.map((f) => `<p>${esc(f.id)} · ${esc(f.reason)}</p>`).join('')}</div>` : ''}
      ${button('close', 'Done', '', '', 'w-primary')}</div>`,
    );
    modal.querySelector('[data-action=close]').focus();
  } catch (e) {
    box.innerHTML = `<p role="alert">${count(batch.updated)} updates confirmed. ${esc(e.message)}</p>${gridButton('apply', 'Retry unfinished batch', 'arrow-repeat', 'w-primary')}`;
    close.disabled = false;
  } finally {
    busy = false;
  }
}

async function act(button) {
  const action = button.dataset.grid;
  if (busy) return;
  if (action === 'retry') return render();
  if (action === 'workspace' || action === 'demo')
    return navigate(action === 'demo' ? 'orders.html?source=demo' : 'orders.html');
  if (action === 'reset-filters') return navigate(page + '.html' + (isDemo() ? '?source=demo' : ''));
  if (['review', 'preview', 'apply', 'reset', 'ask-reset'].includes(action))
    requireAccess(previewRole(), bulkPermission(), db.load().data);
  if (action === 'apply') return commitReview();
  if (!current) return;
  if (action === 'ask-reset')
    return show(
      'Reset sample orders?',
      `<div class="w-stack"><p>Restore the 10,000 demo orders and clear this selection. Workspace records stay unchanged.</p>${gridButton('reset', 'Reset sample', 'arrow-counterclockwise', 'w-primary')}</div>`,
    );
  if (action === 'reset') {
    const close = modal.querySelector('[data-action=close]');
    busy = true;
    button.disabled = close.disabled = true;
    modal.querySelector('[role=alert]')?.remove();
    try {
      await source.request({ op: 'reset' });
      modal.close();
      clear();
      render();
    } catch (e) {
      button.disabled = close.disabled = false;
      button.insertAdjacentHTML('beforebegin', '<p role="alert">' + esc(e.message) + '</p>');
    } finally {
      busy = false;
    }
    return;
  }
  if (action === 'review') return openReview();
  if (action === 'preview') return refreshReview();
  if (action === 'clear' || action === 'select-all') {
    clear();
    all = action === 'select-all';
    paintSelection();
    const first = [...main.querySelectorAll('[data-page-check]')].find((input) => input.offsetWidth);
    first?.focus({ preventScroll: true });
    return;
  }
  if (action === 'export' || action === 'export-picked') {
    button.disabled = true;
    try {
      const result = await source.request(
        { op: 'export', q, selection: action === 'export-picked' ? selection() : undefined },
        controller.signal,
      );
      if (button.isConnected) {
        download(page + (action === 'export-picked' ? '-selected' : ''), result.text);
        flash(count(result.count) + ' records exported');
      }
    } finally {
      button.disabled = false;
    }
  }
}
export function connectTable(go, rerender) {
  if (!kind) return;
  navigate = go;
  render = rerender;
  document.addEventListener('workspace-change', loadTable);
  modal.addEventListener('cancel', (e) => {
    if (busy) e.preventDefault();
  });
  modal.addEventListener('close', () => {
    if (review?.started && review.offset < review.eligible) {
      clear();
      render();
    }
    review = null;
  });
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-grid]');
    if (trigger)
      act(trigger).catch((err) => {
        if (err.name !== 'AbortError') flash(err.message);
      });
    const nav = e.target.closest('.dg a[href]');
    if (
      nav &&
      !e.defaultPrevented &&
      e.button === 0 &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey &&
      new URL(nav.href).pathname === location.pathname
    ) {
      e.preventDefault();
      jump = !!nav.closest('.dg-pager');
      navigate(nav.getAttribute('href'));
    }
    const detail = e.target.closest('[data-details]');
    if (detail) {
      const r = current.rows.find((row) => row.id === detail.dataset.details);
      show(
        'Order ' + esc(r.id),
        `<div class="w-stack"><h3>${esc(r.company)}</h3><p>${date(r.date)} · ${esc(r.channel)}</p>
        <p>${r.quantity} × ${esc(r.product)} · ${money(r.total)}</p>${tag(r.status)}<p>Part of the separate sample order book.</p></div>`,
      );
    }
  });
  main.addEventListener('submit', (e) => {
    if (!e.target.matches('.dg-jump')) return;
    e.preventDefault();
    const n = e.target.elements.p.valueAsNumber;
    jump = true;
    navigate(params({ p: n === 1 ? '' : n }));
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.hasAttribute('data-target') && modal.contains(t)) return refreshReview();
    if (t.matches('[data-size]')) return navigate(params({ size: t.value, p: '' }));
    if (t.matches('[data-sort]')) {
      const [sort, dir] = t.value.split('.');
      return navigate(params({ sort, dir, p: '' }));
    }
    if (t.matches('[data-page-check]')) {
      for (const row of current.rows) toggle(row.id, t.checked);
    } else if (t.dataset.row) toggle(t.dataset.row, t.checked);
    else return;
    paintSelection();
  });
}
