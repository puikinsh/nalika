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

  desktop.addEventListener('change', event => {
    if (event.matches && mobileNavigation.open) {
      Drawer.getOrCreateInstance(mobileNavigation).hide();
    }
  });

  const search = document.querySelector('#nk-page-finder');
  const input = document.querySelector('#nk-page-query');
  const results = document.querySelector('#nk-search-results');
  const status = document.querySelector('#nk-search-status');
  const pages = [...sidebar.querySelectorAll('.nk-navigation-links a')].map(link => ({
    name: link.textContent,
    path: link.getAttribute('href'),
    group: link.closest('details').querySelector('summary span').textContent,
  }));

  function renderResults() {
    const query = input.value.toLocaleLowerCase().trim();
    const matches = query
      ? pages.filter(page => `${page.name} ${page.group} ${page.path}`.toLocaleLowerCase().includes(query))
      : pages.slice(0, 5);

    results.replaceChildren();
    status.textContent = `${matches.length} matching ${matches.length === 1 ? 'page' : 'pages'}`;
    if (!matches.length) {
      const message = document.createElement('li');
      message.className = 'nk-no-results';
      message.textContent = 'No pages match your search.';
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

  search.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    Dialog.getOrCreateInstance(search).hide();
  });
  input.addEventListener('input', renderResults);
  input.addEventListener('keydown', event => {
    const first = results.querySelector('a');
    if (!first || event.key !== 'ArrowDown') return;
    event.preventDefault();
    first.focus();
  });

  document.addEventListener('keydown', event => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k' || document.querySelector('dialog[open]')) return;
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
