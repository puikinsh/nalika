import { db, relevant } from './workspace/store.mjs';
import { queue, href, routes } from './workspace/model.mjs';
import { Dialog, Drawer } from '../../vendor/bootstrap/6.0.0-alpha.2/js/bootstrap.bundle.min.js';

const sidebar = document.querySelector('#nk-desktop-sidebar');

if (sidebar) {
  const desktopToggle = document.querySelector('.nk-desktop-toggle');
  const mobileNavigation = document.querySelector('#nk-mobile-sidebar');
  const desktop = matchMedia('(min-width: 992px)');

  desktopToggle.addEventListener('click', () => {
    const isHidden = document.documentElement.classList.toggle('nk-sidebar-hidden');
    desktopToggle.setAttribute('aria-expanded', String(!isHidden));
  });

  desktop.addEventListener('change', (event) => {
    if (event.matches && mobileNavigation.open) {
      Drawer.getOrCreateInstance(mobileNavigation).hide();
    }
  });

  const search = document.querySelector('#nk-page-finder');
  const input = document.querySelector('#nk-page-query');
  const results = document.querySelector('#nk-search-results');
  const status = document.querySelector('#nk-search-status');
  const pages = [...sidebar.querySelectorAll('.nk-navigation-links a')].map((link) => ({
    name: link.textContent,
    path: link.getAttribute('href'),
    group: link.closest('details').querySelector('summary span').textContent,
  }));

  let records = [];
  function updateWorkspace() {
    const { data } = db.load();
    const count = queue(data, db.read('flags', {})).filter((t) => !t.later && !t.read).length;
    const badge = document.querySelector('.nk-inbox-badge');
    // An earlier cached page can load this script before its toolbar refreshes.
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = !count;
      badge.parentElement.setAttribute('aria-label', 'Action inbox, ' + count + ' unread');
    }
    records = Object.keys(routes)
      .filter((kind) => kind !== 'team')
      .flatMap((kind) =>
        data[kind].map((row) => ({
          name: [row.id, row.subject || row.name || data.customers.find((c) => c.id === row.customer)?.name]
            .filter(Boolean)
            .join(' · '),
          path: href(kind, row.id),
          group: kind,
        })),
      );
  }
  updateWorkspace();
  document.addEventListener('workspace-change', updateWorkspace);
  window.addEventListener('storage', (e) => {
    if (relevant(e)) updateWorkspace();
  });
  setInterval(updateWorkspace, 60000);
  const current = location.pathname.split('/').pop() + location.search;
  const recent = () => db.read('recent', []);
  function remember(path) {
    try {
      db.save('recent', [path, ...recent().filter((p) => p !== path)].slice(0, 5));
    } catch {}
  }
  if (records.some((r) => r.path === current)) remember(current);
  results.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (a) remember(a.getAttribute('href'));
  });
  search.addEventListener('beforetoggle', (e) => {
    if (e.newState === 'open') {
      input.value = '';
      renderResults();
    }
  });
  function renderResults() {
    const query = input.value.toLocaleLowerCase().trim();
    const all = [...pages, ...records];
    const recents = recent()
      .map((path) => all.find((p) => p.path === path))
      .filter(Boolean);
    const matches = query
      ? all.filter((page) => `${page.name} ${page.group} ${page.path}`.toLocaleLowerCase().includes(query))
      : [...new Set([...recents, ...pages])].slice(0, 6);

    results.replaceChildren();
    status.textContent = `${matches.length} matching ${matches.length === 1 ? 'result' : 'results'}`;
    if (!matches.length) {
      const message = document.createElement('li');
      message.className = 'nk-no-results';
      message.textContent = 'No results match your search.';
      results.append(message);
    }

    for (const page of matches) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const label = document.createElement('span');
      label.textContent = page.group;
      link.href = page.path;
      link.textContent = page.name;
      link.append(label);
      item.append(link);
      results.append(item);
    }
  }

  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    Dialog.getOrCreateInstance(search).hide();
  });
  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', (event) => {
    const first = results.querySelector('a');
    if (!first || event.key !== 'ArrowDown') return;
    event.preventDefault();
    first.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (
      !(event.metaKey || event.ctrlKey) ||
      event.key.toLowerCase() !== 'k' ||
      document.querySelector('dialog[open]')
    )
      return;
    event.preventDefault();
    Dialog.getOrCreateInstance(search).show(document.querySelector('.nk-search-trigger'));
  });

  renderResults();
}

const mailToggle = document.querySelector('.nk-mail-toggle');
if (mailToggle) {
  mailToggle.hidden = false;
  mailToggle.addEventListener('click', () => {
    mailToggle.setAttribute('aria-expanded', String(mailToggle.getAttribute('aria-expanded') !== 'true'));
  });
}
