import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const pages = new URL('../nalika/', import.meta.url);
const messages = readFileSync(new URL('js/messages.js', pages), 'utf8');
const locale = readFileSync(new URL('js/locale.js', pages), 'utf8');

function start(query, saved, blocked = false) {
  const root = { dataset: {} };
  let link = new URL('https://example.test/nalika/orders.html' + query);
  const preference = new Map([['nalika.locale.v1', saved]]);
  const context = {
    URL,
    Intl,
    window: {},
    document: { documentElement: root, addEventListener() {} },
    location: link,
    history: {
      replaceState(_state, _title, url) {
        link = url;
      },
    },
    localStorage: {
      getItem(key) {
        if (blocked) throw Error('unavailable');
        return preference.get(key);
      },
      setItem(key, value) {
        if (blocked) throw Error('unavailable');
        preference.set(key, value);
      },
    },
  };
  runInNewContext(messages, context);
  runInNewContext(locale, context);
  return { root, link, preference, api: context.window.NalikaLocale, labels: context.window.NalikaMessages };
}

test('direction is independent of the table sort, page, date range and fragment', () => {
  const { root, link, preference } = start(
    '?lang=ar-EG&direction=rtl&sort=date&dir=desc&from=2026-03-01&page=3#orders',
  );
  assert.equal(root.lang, 'ar');
  assert.equal(root.dir, 'rtl');
  assert.equal(link.search + link.hash, '?sort=date&dir=desc&from=2026-03-01&page=3#orders');
  const saved = preference.get('nalika.locale.v1');
  assert.equal(start('', saved).root.dir, 'rtl');
  assert.equal(start('?lang=de', saved).root.dir, 'ltr');
  assert.equal(start('?direction=ltr', saved).root.lang, 'ar');
  assert.equal(start('?direction=ltr', saved).root.dir, 'ltr');
});

test('unknown preferences fall back to English and a language link works with blocked storage', () => {
  for (const pref of ['{', 'null', '{"lang":"constructor","direction":"wrong"}']) {
    const { root } = start('?lang=__proto__&direction=none', pref);
    assert.deepEqual([root.lang, root.dir], ['en', 'ltr']);
  }
  assert.equal(start('?lang=ar', null, true).root.dir, 'rtl');
});

test('reports format the same UTC day, percentage and USD amount in each locale', () => {
  for (const [lang, loc] of [
    ['de', 'de-DE'],
    ['ar', 'ar-EG'],
    ['en', 'en-US'],
  ]) {
    const { api } = start('?lang=' + lang);
    const date = new Intl.DateTimeFormat(loc, {
      timeZone: 'UTC',
      calendar: 'gregory',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    assert.equal(api.date('2024-02-29'), date.format(new Date(Date.UTC(2024, 1, 29))));
    assert.equal(
      api.percent(12.5),
      new Intl.NumberFormat(loc, { style: 'percent', minimumFractionDigits: 1 }).format(0.125),
    );
    assert.equal(
      api.money(-9876.35, 2),
      new Intl.NumberFormat(loc, {
        style: 'currency',
        currency: 'USD',
        currencyDisplay: lang === 'ar' ? 'code' : 'symbol',
      }).format(-9876.35),
    );
    assert.equal(api.number(10000), new Intl.NumberFormat(loc).format(10000));
    for (const raw of [
      'TKT-706',
      'RET-4183-1',
      'Order checklist.txt',
      'Bank of America',
      'sales@example.test',
    ])
      assert.equal(api.t(raw), raw);
  }
  const { api } = start('?lang=ar');
  assert.equal(api.canonical('جاهز', ['Ready', 'Fulfilled']), 'Ready');
  assert.equal(api.canonical('ORD-٤١٨٣', []), 'ORD-4183');
  assert.equal(start('?lang=de').api.t('10.000'), '10.000');
});

test('each translation preserves message placeholders and supplies both languages', () => {
  const { labels } = start('');
  const slots = (s) => (s.match(/\{\d\}/g) || []).sort();
  for (const [key, pair] of Object.entries(labels)) {
    assert.equal(pair.length, 2, key);
    for (const text of pair) {
      assert.ok(text.trim(), key);
      assert.deepEqual(slots(text), slots(key), key);
    }
  }
});

test('every dashboard page resolves locale before styling and loads the shared overrides last', () => {
  for (const file of readdirSync(pages).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(new URL(file, pages), 'utf8');
    assert.equal(html.match(/src="js\/locale.js\?/g)?.length, 1, file);
    assert.ok(
      html.indexOf('src="js/messages.js?') >= 0 &&
        html.indexOf('src="js/messages.js?') < html.indexOf('src="js/locale.js?'),
      file,
    );
    assert.ok(html.indexOf('src="js/locale.js?') < html.indexOf('rel="stylesheet"'), file);
    assert.ok(html.includes('href="locale.css?'), file);
  }
});
