// Run before the first stylesheet so navigation never flashes the other palette.
(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'nalika.workspaces.v13.appearance';
  const modes = { Light: 'sun', Dark: 'moon-stars', System: 'display' };
  const system = matchMedia('(prefers-color-scheme: light)');
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value && typeof value === 'object' ? value : {};
    } catch {
      return {};
    }
  };
  const choose = value => Object.hasOwn(modes, value) ? value : 'Dark';
  let preference = choose(read().theme);
  let picker;

  const resolve = mode => mode === 'Light' || (mode === 'System' && system.matches) ? 'light' : 'dark';

  function preview() {
    const sample = document.querySelector('.w-appearance .w-sample');
    if (!sample) return;
    const field = document.querySelector('[data-form="appearance"] select[name="theme"]');
    sample.dataset.bsTheme = resolve(field?.value || preference);
  }
  document.addEventListener('workspace-change', preview);
  document.addEventListener('change', event => {
    if (event.target.matches('[data-form="appearance"] select[name="theme"]')) preview();
  });

  function syncControls(syncField = true) {
    if (!picker) return;
    const trigger = picker.querySelector('.nk-theme-trigger');
    trigger.title = 'Theme · ' + preference;
    trigger.setAttribute('aria-label', 'Change theme, current preference ' + preference);
    trigger.firstElementChild.className = 'bi bi-' + modes[preference];
    picker.querySelectorAll('[data-theme-option]').forEach(item => {
      item.setAttribute('aria-pressed', String(preference === item.dataset.themeOption));
    });
    const themeField = document.querySelector('[data-form="appearance"] select[name="theme"]');
    if (themeField && syncField) themeField.value = preference;
    preview();
  }

  function apply(mode, syncField = true) {
    const previous = root.dataset.bsTheme;
    preference = choose(mode);
    root.dataset.bsTheme = resolve(preference);
    root.dataset.nkPreference = preference.toLowerCase();
    syncControls(syncField);
    if (previous !== root.dataset.bsTheme) {
      document.dispatchEvent(new CustomEvent('nalika:theme', { detail: root.dataset.bsTheme }));
    }
  }

  function save(mode) {
    const prefs = read();
    if (prefs.theme !== mode) {
      try {
        localStorage.setItem(key, JSON.stringify({ ...prefs, theme: mode }));
      } catch {
        // With storage disabled the choice still works for the open page.
      }
    }
    apply(mode);
  }

  // A shared preview link applies its choice once. Keep record and report filters intact.
  const link = new URL(location.href);
  const preset = Object.keys(modes).find(name => name.toLowerCase() === link.searchParams.get('theme'));
  if (preset) {
    save(preset);
    link.searchParams.delete('theme');
    history.replaceState(history.state, '', link);
  } else apply(preference);

  system.addEventListener('change', () => {
    if (preference === 'System') apply(preference, false);
    else preview();
  });
  addEventListener('storage', event => {
    if (!event.key || event.key === key) apply(read().theme);
  });
  addEventListener('pageshow', event => {
    if (event.persisted) apply(read().theme || preference);
  });
  document.addEventListener('nalika:preferences', () => apply(read().theme));

  document.addEventListener('DOMContentLoaded', () => {
    picker = document.createElement('div');
    picker.className = 'nk-menu-anchor nk-theme-picker';
    picker.innerHTML = `
      <button type="button" class="nk-icon-button nk-theme-trigger" data-bs-toggle="menu"
              data-bs-placement="bottom-end" aria-expanded="false" aria-controls="nk-theme-menu">
        <i class="bi" aria-hidden="true"></i>
      </button>
      <div class="menu nk-pop-menu" id="nk-theme-menu" aria-label="Theme">
        <p class="nk-menu-heading">Theme</p>
        ${Object.entries(modes).map(([name, icon])=>`
          <button type="button" class="menu-item" data-theme-option="${name}">
            <i class="bi bi-${icon}" aria-hidden="true"></i>${name}
            <i class="bi bi-check-lg" aria-hidden="true"></i>
          </button>`).join('')}
      </div>`;
    const settings = document.querySelector('.nk-settings-trigger');
    if (settings) settings.before(picker);
    else {
      picker.classList.add('nk-theme-standalone');
      document.body.prepend(picker);
    }
    syncControls();
    picker.addEventListener('click', event => {
      const option = event.target.closest('[data-theme-option]');
      if (!option) return;
      save(option.dataset.themeOption);
      picker.querySelector('.nk-theme-trigger').focus({ preventScroll: true });
    });
  });
})();
