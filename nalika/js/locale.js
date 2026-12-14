// Resolve the language and reading direction before stylesheets or workspace modules load.
(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'nalika.locale.v1';
  const languages = {
    en: { locale: 'en-US', name: 'English', dir: 'ltr' },
    de: { locale: 'de-DE', name: 'Deutsch', dir: 'ltr' },
    ar: { locale: 'ar-EG', name: 'العربية', dir: 'rtl' },
  };
  const url = new URL(location.href);
  function read() {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  }
  const validLanguage = (value) => Object.hasOwn(languages, value);
  const validDirection = (value) => ['auto', 'ltr', 'rtl'].includes(value);
  const saved = read();
  const requested = url.searchParams.get('lang')?.split('-')[0].toLowerCase();
  const override = url.searchParams.get('direction');
  const lang = validLanguage(requested) ? requested : validLanguage(saved.lang) ? saved.lang : 'en';
  const direction = validDirection(override)
    ? override
    : validLanguage(requested)
      ? 'auto'
      : validDirection(saved.direction)
        ? saved.direction
        : 'auto';
  const { locale } = languages[lang];
  root.lang = lang;
  root.dir = direction === 'auto' ? languages[lang].dir : direction;
  root.dataset.direction = direction;
  // Use a separate parameter from the data grid's dir=asc|desc. Never save a locale in a view.
  let volatile = false;
  if (requested !== undefined || override !== null) {
    try {
      localStorage.setItem(key, JSON.stringify({ lang, direction }));
    } catch {
      volatile = true;
    }
    url.searchParams.delete('lang');
    url.searchParams.delete('direction');
    history.replaceState(history.state, '', url);
  }
  const numberFormats = new Map();
  function number(n, options = {}) {
    const id = JSON.stringify(options);
    if (!numberFormats.has(id)) numberFormats.set(id, new Intl.NumberFormat(locale, options));
    return numberFormats.get(id).format(n);
  }
  const money = (n, digits = 0) =>
    number(n, {
      style: 'currency',
      currency: 'USD',
      currencyDisplay: lang === 'ar' ? 'code' : 'symbol',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  const percent = (n, digits = 1) =>
    number(n / 100, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits });
  const dateFormats = new Map();
  function date(iso, style = 'full') {
    if (!iso) return '—';
    const opt = { timeZone: 'UTC', calendar: 'gregory', month: 'short' };
    if (style !== 'month') opt.day = 'numeric';
    if (style === 'full') opt.year = 'numeric';
    if (!dateFormats.has(style)) dateFormats.set(style, new Intl.DateTimeFormat(locale, opt));
    return dateFormats.get(style).format(new Date(iso + 'T00:00:00Z'));
  }
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
  const catalog = window.NalikaMessages || {};
  const column = lang === 'ar' ? 1 : 0;
  const lookup = (key) => (lang !== 'en' && Object.hasOwn(catalog, key) ? catalog[key][column] : undefined);
  const patterns = [];
  if (lang !== 'en')
    for (const [key, pair] of Object.entries(catalog)) {
      if (!key.includes('{0}')) continue;
      // Restrict the generic progress pattern to quantities. Company names may contain "of".
      const slot = key === '{0} of {1}' ? '([0-9٠-٩.,٬]+)' : '(.+?)';
      const source = key
        .split(/\{\d\}/)
        .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join(slot);
      patterns.push([new RegExp('^' + source + '$', 'u'), pair[column], key.replace(/\{\d\}/g, '').length]);
    }
  patterns.sort((a, b) => b[2] - a[2]);
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const simple = /^([+\-−]?)(\$?)(\d+(?:,\d{3})*(?:\.\d+)?)(%)?$/;
  function atom(text) {
    if (!text) return text;
    if (
      /^(?:ORD|INV|TKT|CR|RET|USR|DEMO|CUS|SKU|PRJ|DL|TSK)-[A-Z\d-]+$/.test(text) ||
      /^[^\s]+@[^\s]+$/.test(text)
    )
      return text;
    // The Arabic singular is a word, so allow exact labels such as "1 order" for both digit sets.
    const translated = lookup(text) || (lang === 'ar' && text.includes('١') && lookup(normalizeDigits(text)));
    if (translated) return translated;
    const longDate = text.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
    if (longDate && months.includes(longDate[1])) {
      const [, name, day, year] = longDate;
      const month = String(months.indexOf(name) + 1).padStart(2, '0');
      const iso = year + '-' + month + '-' + day.padStart(2, '0');
      if (!isNaN(Date.parse(iso))) return date(iso);
    }
    const month = months.indexOf(text);
    if (month >= 0) return date('2024-' + String(month + 1).padStart(2, '0') + '-01', 'month');
    if (lang === 'de' && /^\d{1,3}(?:\.\d{3})+$/.test(text)) return text;
    const m = text.match(simple);
    if (m) {
      const n = Number(m[3].replaceAll(',', '')) * (m[1] && m[1] !== '+' ? -1 : 1);
      const precision = (m[3].split('.')[1] || '').length;
      if (!Number.isFinite(n) || precision > 20) return text;
      const sign = m[1] === '+' ? '+' : '';
      return (
        sign +
        (m[2]
          ? money(n, precision)
          : m[4]
            ? percent(n, precision)
            : number(n, { minimumFractionDigits: precision, maximumFractionDigits: Math.max(3, precision) }))
      );
    }
    if (/^\d{4}-\d\d-\d\d$/.test(text) && !isNaN(Date.parse(text))) return date(text);
    return text;
  }
  function phrase(text, depth = 0) {
    if (!text) return '';
    if (/^[^/]+\.(?:txt|pdf|svg|json|csv|zip|html|js|css|png|jpe?g|webp)$/i.test(text)) return text;
    const value = atom(text);
    if (value !== text || depth > 2) return value;
    if (/^[●·] /.test(text)) return text.slice(0, 2) + phrase(text.slice(2), depth + 1);
    if (text.endsWith(' ·')) return phrase(text.slice(0, -2), depth + 1) + ' ·';
    if (text.endsWith(' *')) return phrase(text.slice(0, -2), depth + 1) + ' *';
    if (text.includes(' · '))
      return text
        .split(' · ')
        .map((x) => phrase(x, depth + 1))
        .join(' · ');
    if (text.includes(' — '))
      return text
        .split(' — ')
        .map((x) => phrase(x, depth + 1))
        .join(' — ');
    if (text.includes(' – '))
      return text
        .split(' – ')
        .map((x) => phrase(x, depth + 1))
        .join(' – ');
    if (/ [↑↓]$/.test(text)) return atom(text.slice(0, -2)) + text.slice(-2);
    if (text.length < 290)
      for (const [rx, template] of patterns) {
        const match = text.match(rx);
        if (match) return template.replace(/\{(\d)\}/g, (_, i) => phrase(match[+i + 1], depth + 1));
      }
    return text;
  }
  function t(value) {
    if (lang === 'en' || typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (!trimmed) return value;
    const translated = phrase(trimmed.replace(/\s+/g, ' '));
    return translated === trimmed.replace(/\s+/g, ' ') ? value : value.replace(trimmed, () => translated);
  }
  const normalizeDigits = (s) =>
    s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[\u061c\u200e\u200f]/g, '');
  // Preserve canonical query values when someone searches for a translated status or channel.
  function canonical(value, choices) {
    if (!value || lang === 'en') return value;
    const term = normalizeDigits(value.trim()).toLocaleLowerCase(locale);
    return choices.find((option) => t(option).toLocaleLowerCase(locale) === term) || normalizeDigits(value);
  }
  const api = (window.NalikaLocale = {
    lang,
    locale,
    direction,
    rtl: root.dir === 'rtl',
    t,
    number,
    money,
    date,
    percent,
    relative,
    normalizeDigits,
    canonical,
  });
  // Translate interface text and accessibility labels only. Never replace markup, control values,
  // identifiers, editable content, code samples or user-supplied names.
  const skip =
    '.tm-person b,.tm-person .tm-mark,[name=view] option,[name=owner] option:not([value=""]):not([value=Unassigned]),[name=assignee] option,.w-note p[data-user],[translate=no],script,style,pre,code,kbd,template,[contenteditable=true],.CodeMirror,.ql-editor,.apexcharts-canvas,#w-views option:not([value=""]),[data-nk-locale]';
  const attrs = [
    'aria-label',
    'placeholder',
    'title',
    'data-label',
    'data-bs-title',
    'data-bs-original-title',
    'aria-description',
    'aria-valuetext',
  ];
  const cache = new WeakMap();
  function translateText(node) {
    const el = node.parentElement;
    if (
      !el ||
      el.tagName === 'TEXTAREA' ||
      !node.data.trim() ||
      el.closest(skip) ||
      cache.get(node) === node.data
    )
      return;
    const localized = t(node.data);
    if (localized === node.data) return;
    // A native option without a value inherits its text. Freeze the original before translating.
    if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', el.value);
    cache.set(node, localized);
    node.data = localized;
  }
  function labels(el) {
    for (const name of attrs) {
      const source = el.getAttribute(name);
      if (!source) continue;
      const localized = t(source);
      if (localized !== source) el.setAttribute(name, localized);
    }
  }
  function translate(node) {
    if (lang === 'en') return;
    if (node.nodeType === 3) return translateText(node);
    if (node.nodeType !== 1 || node.closest(skip)) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (child) =>
      child.nodeType === 1 && child.matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    );
    labels(node);
    while (walker.nextNode()) {
      const child = walker.currentNode;
      if (child.nodeType === 3) translateText(child);
      else labels(child);
    }
  }
  api.translate = translate;
  function init() {
    if (lang !== 'en') {
      document.title = document.title
        .split(/( · | — | \| | - )/)
        .map((x) => t(x))
        .join('');
      translate(document.body);
      // Shared controls, legacy pages and third-party widgets also add content outside app.render().
      const observer = new MutationObserver((changes) => {
        for (const change of changes) {
          if (change.type === 'characterData') translateText(change.target);
          else if (change.type === 'attributes') {
            if (!change.target.closest(skip)) labels(change.target);
          } else for (const node of change.addedNodes) if (node.isConnected) translate(node);
        }
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
        attributeFilter: attrs,
      });
    }
    languagePicker();
    if (lang !== 'en') {
      const syncDate = (input) => {
        const label = input.parentElement.querySelector('.nk-date-value');
        if (label) label.textContent = input.value ? date(input.value) : '';
      };
      document.addEventListener('input', (e) => {
        if (e.target.matches('.nk-date input')) syncDate(e.target);
      });
      document.addEventListener('change', (e) => {
        if (e.target.matches('.nk-date input')) syncDate(e.target);
      });
      const syncDates = () => document.querySelectorAll('.nk-date input').forEach(syncDate);
      addEventListener('pageshow', syncDates);
      addEventListener('storage', syncDates);
    }
    if (volatile)
      document.addEventListener(
        'click',
        (event) => {
          const a = event.target.closest('a[href]');
          if (!a || a.hasAttribute('download')) return;
          const link = new URL(a.href, location.href);
          if (
            link.searchParams.has('lang') ||
            link.origin !== location.origin ||
            !link.pathname.endsWith('.html')
          )
            return;
          link.searchParams.set('lang', lang);
          link.searchParams.set('direction', direction);
          a.href = link;
        },
        true,
      );
  }
  function languagePicker() {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'nk-icon-button nk-language';
    trigger.dataset.nkLocale = '';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'nk-language-dialog');
    trigger.title = t('Language and direction') + ' · ' + languages[lang].name;
    trigger.setAttribute('aria-label', lang.toUpperCase() + ' · ' + trigger.title);
    trigger.innerHTML = `<i aria-hidden="true" class="bi bi-globe2"></i><span>${lang.toUpperCase()}</span>`;
    const settings = document.querySelector('.nk-settings-trigger');
    if (settings) settings.before(trigger);
    else {
      trigger.classList.add('nk-language-alone');
      const bar = document.querySelector('.studio header');
      if (bar) bar.append(trigger);
      else document.body.prepend(trigger);
    }
    const dialog = document.createElement('dialog');
    dialog.id = 'nk-language-dialog';
    dialog.dataset.nkLocale = '';
    dialog.setAttribute('aria-labelledby', 'nk-language-heading');
    document.body.append(dialog);
    dialog.addEventListener('close', () => trigger.focus({ preventScroll: true }));
    trigger.addEventListener('click', () => {
      const now = new Date();
      dialog.innerHTML = `<form>
      <header><h2 id="nk-language-heading">${t('Language and direction')}</h2>
      <button type="button" class="nk-icon-button" aria-label="${t('Close')}" data-dismiss><i class="bi bi-x-lg" aria-hidden="true"></i></button></header>
      <fieldset><legend>${t('Language')}</legend>
      ${Object.entries(languages)
        .map(([id, item]) => {
          const when = new Intl.DateTimeFormat(item.locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
            now,
          );
          const amount = new Intl.NumberFormat(item.locale, {
            style: 'currency',
            currency: 'USD',
            currencyDisplay: id === 'ar' ? 'code' : 'symbol',
            maximumFractionDigits: 0,
          }).format(1280);
          return `<label class="nk-lang-choice"><input type="radio" name="lang" value="${id}" ${id === lang ? 'checked' : ''}>
        <span lang="${id}" dir="${item.dir}"><b>${item.name}</b><small><bdi dir="${item.dir}">${when}</bdi> · <bdi dir="${item.dir}">${amount}</bdi></small></span><i class="bi bi-check-circle-fill" aria-hidden="true"></i></label>`;
        })
        .join('')}</fieldset>
      <fieldset><legend>${t('Reading direction')}</legend><div class="nk-dir-group">
       ${[
         ['auto', 'Automatic'],
         ['ltr', 'Left to right'],
         ['rtl', 'Right to left'],
       ]
         .map(
           ([value, label]) =>
             `<label><input type="radio" name="direction" value="${value}" ${value === direction ? 'checked' : ''}>${t(label)}</label>`,
         )
         .join('')}
      </div></fieldset>
      <p>${t('Applies across Nalika. The page will reload. Amounts stay in USD.')}</p>
      <footer><button type="button" data-dismiss>${t('Cancel')}</button><button type="submit">${t('Apply')}</button></footer>
     </form>`;
      dialog.showModal();
      dialog.querySelector('input:checked').focus({ preventScroll: true });
    });
    dialog.addEventListener('click', (e) => {
      if (e.target.closest('[data-dismiss]')) dialog.close();
    });
    dialog.addEventListener('submit', (e) => {
      e.preventDefault();
      const form = new FormData(e.target);
      const link = new URL(location.href);
      link.searchParams.set('lang', form.get('lang'));
      link.searchParams.set('direction', form.get('direction'));
      dialog.close();
      location.replace(link);
    });
  }
  document.addEventListener('DOMContentLoaded', init, { once: true });
})();
