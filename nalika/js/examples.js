// The file and mail examples never upload files or send messages.
const byId = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const inks = ['sky', 'iris', 'mint', 'gold', 'rose'];
function make(tag, text, cls) {
  const item = document.createElement(tag);
  if (text != null) item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function icon(name, ink) {
  const i = make('i', null, 'bi bi-' + name);
  i.setAttribute('aria-hidden', 'true');
  if (ink) i.dataset.ink = ink;
  return i;
}
function link(path, label, cls) {
  const a = make('a', label, cls);
  a.href = path;
  return a;
}
function button(label, type, fn) {
  const b = make('button', null, 'ex-icon');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.append(icon(type));
  b.addEventListener('click', fn);
  return b;
}
function avatar(name, i) {
  const badge = make('span', name.split(' ').map(part => part[0]).join('').slice(0, 2), 'dash-avatar');
  badge.dataset.ink = inks[i % inks.length];
  badge.setAttribute('aria-hidden', 'true');
  return badge;
}
function announce(text) {
  byId('example-status').textContent = text;
}
function filters(render) {
  const field = byId('example-search');
  const controls = document.querySelectorAll('[data-filter]');
  let folder = controls[0].dataset.filter;
  function refresh() {
    render(folder, field.value.toLowerCase().trim());
  }
  for (const control of controls) control.addEventListener('click', () => {
    folder = control.dataset.filter;
    controls.forEach(b => b.setAttribute('aria-pressed', String(control === b)));
    refresh();
  });
  field.addEventListener('input', refresh);
  refresh();
  return refresh;
}
function rowActions(kind, item, refresh, list) {
  const actions = make('div', null, 'ex-item-actions');
  function restoreFocus(index) {
    const pos = [...list.children].indexOf(actions.parentElement);
    refresh();
    const rows = [...list.children];
    const row = rows[Math.min(pos, rows.length - 1)];
    (row?.querySelectorAll('button')[index] || byId('example-search')).focus();
  }
  if (!item.trash) {
    const star = button('Star ' + kind, item.star ? 'star-fill' : 'star', () => {
      item.star = !item.star;
      restoreFocus(0);
    });
    star.setAttribute('aria-pressed', String(!!item.star));
    actions.append(star);
  }
  actions.append(button((item.trash ? 'Restore ' : 'Move to trash: ') + kind, item.trash ? 'arrow-counterclockwise' : 'trash', () => {
    item.trash = !item.trash;
    restoreFocus(item.trash ? 1 : 0);
  }));
  return actions;
}

function files() {
  const samples = [
    ['Store performance.pdf', 'file-earmark-pdf', 'rose', 'pdf/store-performance.pdf'],
    ['Order checklist.txt', 'file-earmark-text', 'sky', 'Confirm stock\nValidate delivery address\nPack and dispatch\nRecord the tracking number'],
    ['Channel sales.csv', 'file-earmark-spreadsheet', 'mint', 'sales.csv'],
    ['Launch brief.txt', 'file-earmark-text', 'iris', 'Launch brief\n\nOwner: Samira Bond\nScope: Add customer account navigation and review support shortcuts before release.'],
    ['Camera artwork.svg', 'file-earmark-image', 'sky', 'img/new-product/7-small.svg'],
    ['Channel sales.json', 'file-earmark-code', 'mint', 'sales.json'],
    ['Support handoff.txt', 'file-earmark-text', 'gold', 'Support handoff\n\nReview unassigned tickets, check the last reply and assign a follow-up before the next shift.'],
    ['Watch artwork.svg', 'file-earmark-image', 'iris', 'img/new-product/5-small.svg'],
  ];
  const entries = samples.map(([name, symbol, ink, value], i) => ({
    name, symbol, ink, star: [0, 2].includes(i),
    url: /\.(pdf|svg|csv|json)$/.test(name) ? value : URL.createObjectURL(new Blob([value], { type: 'text/plain' })),
  }));
  const list = byId('file-list');
  const refresh = filters((folder, term) => {
    const visible = entries.filter(f => (folder === 'Trash' ? f.trash : !f.trash) && (folder !== 'Starred' || f.star));
    const matches = (folder === 'Recent' ? visible.slice(0, 4) : visible).filter(f => f.name.toLowerCase().includes(term));
    list.replaceChildren();
    for (const f of matches) {
      const row = make('li');
      const file = link(f.url, f.name);
      file.download = f.name;
      file.prepend(icon(f.symbol, f.ink));
      file.append(make('small', f.info || 'Download sample'));
      row.append(file, rowActions(f.name, f, refreshFiles, list));
      list.append(row);
    }
    announce(matches.length ? matches.length + (matches.length === 1 ? ' file' : ' files') : 'No files in this view.');
  });
  function refreshFiles() { refresh(); }
  byId('add-files').onclick = () => byId('local-files').click();
  byId('local-files').onchange = e => {
    for (const file of e.target.files) {
      entries.unshift({ name: file.name, url: URL.createObjectURL(file), symbol: 'file-earmark', ink: 'sky', info: 'Local · ' + Math.ceil(file.size / 1024) + ' KB' });
    }
    e.target.value = '';
    byId('example-search').value = '';
    document.querySelector('[data-filter]').click();
  };
}

const mail = [
  ['Samira Bond', 'Stock check before dispatch', 'The camera delivery landed this morning. Could you confirm the quantities before we release the next batch of orders?', 'Inventory', 'inventory', '9:42 am'],
  ['Morgan Blake', 'Sales report for the team review', 'I added the channel totals to the store report. The storefront generated most of the sales. Let’s check the wholesale figures together before the team review.', 'Store report', 'pdf-viewer', '9:15 am'],
  ['Avery Chen', 'Customer portal sign-off', 'The navigation audit is ready. Please open the task board and move the sign-in work into review once the mobile checks pass.', 'Task board', 'kanban-board', '8:30 am'],
  ['Jordan Lee', 'Renewals to follow up', 'Three customers asked about their renewal dates. The account notes are ready. Please confirm that each call has an owner.', 'Follow-ups', 'follow-ups', 'Yesterday'],
  ['Riley Stone', 'Weekend support coverage', 'I can take the morning shift. Can you cover the afternoon and check which tickets still need a first reply?', 'Support', 'support', 'Yesterday'],
  ['Jamie Ford', 'Catalog photography', 'The new camera and watch artwork is ready to review. Please check the files before updating the catalog.', 'File manager', 'file-manager', 'Monday'],
  ['Casey Ward', 'Billing export', 'I left a note on the invoice review. Please check the open balances against the customer records when you have a moment.', 'Invoices', 'invoices', 'Monday'],
  ['Robin Hall', 'Guide to dashboard themes', 'The new article explains how to check both themes. Can you try the chart controls while switching appearance?', 'Blog', 'blog', 'Friday'],
].map(([sender, subject, body, label, route, time], i) => ({
  id: String(i + 1), sender, subject, body, label, route, time, read: i >= 3, star: i === 1,
}));
const mailKey = 'nalika.classic.inbox.v1';
function loadFlags() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(mailKey));
    for (const m of mail) for (const k of ['read','trash','star']) {
      if (typeof saved?.[m.id]?.[k] === 'boolean') m[k] = saved[m.id][k];
    }
  } catch { /* Start with sample flags. */ }
}
function saveFlags() {
  try {
    sessionStorage.setItem(mailKey, JSON.stringify(Object.fromEntries(mail.map(({id, read, star, trash}) =>
      [id, { read, star, trash: !!trash }]))));
  } catch { /* Keep the current view usable without storage. */ }
}
function inbox() {
  const list = byId('mail-list');
  loadFlags();
  const refresh = filters((folder, term) => {
    const matches = mail.filter(m => (folder === 'Trash' ? m.trash : !m.trash)
      && (folder !== 'Unread' || !m.read) && (folder !== 'Starred' || m.star)
      && [m.sender, m.subject, m.body].some(x => x.toLowerCase().includes(term)));
    list.replaceChildren();
    for (const m of matches) {
      const row = make('li', null, m.read ? '' : 'ex-unread');
      const a = link('mailbox-view.html?id=' + m.id);
      const content = make('span');
      content.append(make('strong', m.subject), make('small', m.body));
      a.append(avatar(m.sender, +m.id), make('span', m.sender), content, make('small', m.time));
      if (!m.read) a.prepend(make('span', 'Unread', 'visually-hidden'));
      row.append(a, rowActions(m.subject, m, update, list));
      list.append(row);
    }
    announce(matches.length ? matches.length + (matches.length === 1 ? ' message · ' : ' messages · ') + matches.filter(m => !m.read).length + ' unread' : 'No matching messages.');
  });
  function update() { saveFlags(); refresh(); }
  window.addEventListener('pageshow', e => { if (e.persisted) { loadFlags(); refresh(); } });
}
function read() {
  loadFlags();
  const m = mail.find(m => m.id === query.get('id')) || mail[0];
  m.read = true;
  saveFlags();
  document.querySelector('h1').textContent = m.subject;
  document.title = m.subject + ' · Nalika';
  document.querySelector('main a[href="mailbox-compose.html"]').href += '?reply=' + m.id;
  byId('mail-author').append(avatar(m.sender, +m.id), make('strong', m.sender));
  byId('mail-time').textContent = m.time;
  byId('mail-text').append(make('p', m.body), link(m.route + '.html', m.label + ' ↗', 'dash-link'));
  const mark = make('button', 'Mark unread', 'nk-action');
  mark.onclick = () => { m.read = false; saveFlags(); location.assign('mailbox.html'); };
  const trash = make('button', m.trash ? 'Restore' : 'Move to trash', 'nk-action');
  trash.onclick = () => { m.trash = !m.trash; saveFlags(); location.assign('mailbox.html'); };
  byId('mail-actions').append(mark, trash);
}
function compose() {
  const form = byId('compose-form');
  const editor = () => document.querySelector('#nk-message-editor .ql-editor') || byId('nk-message-editor');
  const preview = byId('message-preview');
  const reply = mail.find(m => m.id === query.get('reply'));
  if (reply) {
    byId('mail-to').value = reply.sender.toLowerCase().replace(' ', '.') + '@example.com';
    byId('mail-subject').value = 'Re: ' + reply.subject;
  }
  const hide = () => { preview.hidden = true; announce(''); };
  form.addEventListener('input', hide);
  byId('attach-files').onclick = () => byId('mail-files').click();
  byId('mail-files').onchange = e => {
    byId('file-names').textContent = Array.from(e.target.files, f => f.name).join(', ');
    hide();
  };
  byId('discard-message').onclick = () => {
    form.reset();
    if (window.Quill && editor().classList.contains('ql-editor')) Quill.find(byId('nk-message-editor')).setText('');
    else editor().textContent = '';
    byId('file-names').textContent = '';
    hide();
    byId('mail-to').focus();
  };
  form.onsubmit = e => {
    e.preventDefault();
    const text = editor().innerText.trim();
    if (!text) { announce('Write a message before previewing it.'); editor().focus(); return; }
    preview.querySelector('h2').textContent = byId('mail-subject').value;
    preview.querySelector('p').textContent = 'To ' + [byId('mail-to').value, byId('mail-cc').value].filter(Boolean).join(', ');
    preview.querySelector('div').textContent = text + '\n\n' + byId('file-names').textContent;
    preview.hidden = false;
    preview.focus();
  };
  form.querySelector('[type=submit]').disabled = false;
}
if (byId('file-list')) files();
if (byId('mail-list')) inbox();
if (byId('mail-reading')) read();
if (byId('compose-form')) compose();

const stories = [
  ['Building a dashboard with Bootstrap 6', 'Design', 'grid', 'index', 'Store overview',
    'Start with the decision your customer needs to make, then choose the chart and controls.',
    'A store manager wants to know why revenue fell while orders rose. Put both measures near each other and keep the reporting period in view. An order count without a date range leaves the hardest part of the question unanswered.',
    'Try the comparison', 'Open Store overview and switch Sales to Orders. Compare the same months, then choose Quarterly. A useful export keeps the same grouping so a teammate can follow the calculation.',
    'Will the export change when I group by quarter?', 'Yes. Each exported row adds the three months in that quarter.'],
  ['Why order totals change after a return', 'Commerce', 'bag-check', 'orders', 'Orders',
    'Follow a single order from the list to its customer record before reconciling a report.',
    'A busy day can hide a costly cancellation. Pick a recent order, open its detail page and note the customer, fulfillment status and order total. An order can still appear in the history after it stops contributing to net sales.',
    'Check the source', 'Return to the list and filter by status. Compare the cancelled rows separately. Save that view if the same question comes up every week.',
    'Where can I see who placed an order?', 'Open the order and follow its customer link.'],
  ['A better first reply for support', 'Support', 'chat-left-text', 'support', 'Support',
    'Give the next agent a clear account history, an owner and a specific next step.',
    'Before replying, read the most recent customer message and check the account for related billing or order activity. Include the relevant record number so the customer does not need to repeat it.',
    'Leave a clear handoff', 'Assign the ticket to the person who can resolve it. If the answer depends on another team, record when you will follow up and what you still need.',
    'How do I find requests without an owner?', 'Open Support and filter for unassigned tickets.'],
  ['What changed in the last 30 days?', 'Reporting', 'bar-chart', 'reports', 'Reports',
    'Compare equivalent periods and trace a surprising metric back to its rows.',
    'Start with a fixed date range and note the comparison period. A partial week against a full week can make a healthy business look slow. Check the dates before changing the team’s priorities.',
    'Inspect the difference', 'Choose the metric you want to understand. Check the underlying records and export the filtered view. Keep the date range next to the file when sharing your findings.',
    'Does the date range carry between reports?', 'Yes. Switch report tabs to compare the same period.'],
  ['A calmer weekly planning session', 'Projects', 'kanban', 'index-3', 'Project dashboard',
    'Use the review queue and upcoming deadlines to decide what needs attention first.',
    'Start with tasks waiting for review. A short review can unblock several people, while opening another task adds to the work already in progress.',
    'Plan the next seven days', 'Read the deadlines below the board and check each owner. Move work with the status selector or drag handle. The project workspace uses the same records.',
    'Can I move a task without dragging?', 'Yes. Choose the next stage from its status menu.'],
  ['Choosing a useful reorder point', 'Inventory', 'boxes', 'inventory', 'Inventory',
    'Spot stock that needs attention before accepting the next batch of orders.',
    'Compare the stock on hand with the minimum quantity for each item. A popular item with a long delivery time may need a higher minimum than a rarely ordered accessory.',
    'Review a product', 'Open a low-stock item and check its recent demand. Verify the supplier’s delivery window before deciding how much to reorder.',
    'Where should I start?', 'Use the low-stock filter and inspect the items closest to zero first.'],
  ['Keeping renewal notes in one place', 'Customers', 'people', 'customers', 'Customers',
    'Connect a billing question, a support request and a follow-up to one account.',
    'Find the company in Customers and check its plan and invoice history. Look for an open ticket that could affect the renewal conversation before scheduling another call.',
    'Make the next step specific', 'Create a follow-up with a named owner and due date. Include the invoice or ticket number in the note to make the handoff easy to follow.',
    'Will the follow-up appear outside this profile?', 'Yes. You can also find it in Follow-ups.'],
  ['Checking a chart in both themes', 'Appearance', 'circle-half', 'appearance', 'Appearance',
    'Review axes, tooltips and field boundaries without losing your place on the page.',
    'Switch from dark to light in the toolbar while a quarterly chart is open. The labels and grid should adapt, and the selected period should stay the same.',
    'Check more than color', 'Try moving through the controls with Tab. Check the focus outline against both surfaces and verify that each label still explains what the control does.',
    'Can the dashboard follow my device?', 'Choose System in the theme menu.'],
];
const authors = ['Samira Bond', 'Morgan Blake', 'Jordan Lee', 'Avery Chen'];
function storiesList() {
  const root = byId('articles');
  const search = byId('example-search');
  function render() {
    root.replaceChildren();
    stories.forEach(([title, section, glyph, , , description], i) => {
      const author = authors[i % authors.length];
      if (![title, section, author, description].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())) return;
      const card = make('article', null, 'dash-panel ex-story');
      card.dataset.ink = inks[i % inks.length];
      const category = make('div', section, 'ex-byline');
      category.prepend(icon(glyph));
      const heading = make('h2');
      heading.append(link('blog-details.html?post=' + (i + 1), title));
      const byline = make('div', author, 'ex-byline');
      byline.prepend(avatar(author, i));
      byline.append(icon('arrow-up-right'));
      card.append(category, heading, make('p', description), byline);
      root.append(card);
    });
    announce(root.childElementCount ? '' : 'No articles found. Try a topic or author.');
  }
  search.addEventListener('input', render);
  render();
}
function article() {
  const i = Math.max(0, stories.findIndex((_, n) => String(n + 1) === query.get('post')));
  const [title, section, , url, name, summary, intro, sub, text, question, reply] = stories[i];
  const author = authors[i % authors.length];
  const body = byId('article-body');
  document.title = title + ' · Nalika';
  document.querySelector('h1').textContent = title;
  const by = make('div', author + ' · ' + section, 'ex-byline');
  by.prepend(avatar(author, i));
  body.append(by, make('p', summary, 'ex-intro'), make('p', intro), make('h2', sub), make('p', text),
    link(url + '.html', 'Open ' + name + ' ↗', 'nk-action'));
  const box = byId('comment-body');
  const add = (name, message) => {
    const row = make('li');
    const note = make('div');
    const respond = make('button', 'Reply', 'dash-link');
    respond.type = 'button';
    respond.onclick = () => {
      if (!box.value) box.value = '@' + name + ' ';
      box.focus();
    };
    note.append(make('strong', name), make('p', message));
    row.append(note, respond);
    byId('article-comments').querySelector('ul').append(row);
  };
  add('Riley Stone', question);
  add(author, reply);
  const form = byId('comment-form');
  form.onsubmit = e => {
    e.preventDefault();
    const name = byId('comment-name').value.trim(), body = box.value.trim();
    if (!name || !body) return announce('Enter a display name and a comment.');
    add(name, body);
    form.reset();
    announce('Comment added to this preview.');
  };
  form.querySelector('button').disabled = false;
}
if (byId('articles')) storiesList();
if (byId('article-body')) article();
