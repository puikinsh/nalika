// Start the supplied loopback preview first. Each journey uses isolated browser storage.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';

async function exercise(engine, width, root) {
  const b = await engine.launch();
  try {
    const p = await b.newPage({ viewport: { width, height: 840 }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    const el = (s) => p.locator(s);
    const go = async (path) => {
      await p.goto(root + path);
      await el('main h1').first().waitFor();
    };
    const table = () => el('.dg-scroll tbody tr').first().waitFor();
    const ids = () => el('[data-row]').evaluateAll((nodes) => nodes.map((el) => el.dataset.row));
    const assertText = async (s, txt) => assert.equal((await el(s).first().textContent()).trim(), txt);
    const csv = async (sel) => {
      const [file] = await Promise.all([p.waitForEvent('download'), el(sel).first().click()]);
      return fs.readFile(await file.path(), 'utf8');
    };
    const change = async (lang, dir = 'auto') => {
      await el('button.nk-language').click();
      await el('#nk-language-dialog input[value=' + lang + ']').check();
      await el('#nk-language-dialog input[value=' + dir + ']').check();
      await Promise.all([p.waitForEvent('load'), el('#nk-language-dialog [type=submit]').click()]);
      await el(
        'html[lang=' +
          lang +
          '][dir=' +
          (dir === 'auto' ? (lang === 'ar' ? 'rtl' : 'ltr') : dir) +
          '] main h1',
      )
        .first()
        .waitFor();
    };
    const geometry = async (rtl) => {
      const result = await p.evaluate((rtl) => {
        const r = (e) => e.getBoundingClientRect();
        const side = r(document.querySelector('#nk-desktop-sidebar'));
        const main = r(document.querySelector('.all-content-wrapper'));
        const t = [...document.querySelectorAll('.nk-topbar :is(a,button)')].map(r).filter((x) => x.width);
        return [
          document.documentElement.scrollWidth <= innerWidth + 1,
          !side.width || (rtl ? side.x >= main.right - 1 : side.right <= main.x + 1),
          t.every((x, i) => !i || (rtl ? x.right <= t[i - 1].x + 1 : x.x >= t[i - 1].right - 1)),
          ![...document.querySelectorAll('main .w-btn,.dg-head,.rt-rail,.w-filter,.tm-row')].some(
            (e) => e.clientWidth && e.scrollWidth > e.clientWidth + 3,
          ),
        ];
      }, rtl);
      assert.deepEqual(result, [true, true, true, true], p.url() + ' ' + JSON.stringify(result));
    };
    const tableCSV = '[data-grid=export]';
    const record = 'orders.html?sort=total&dir=desc&hide=channel&size=10&status=Fulfilled';
    await go(record);
    await table();
    const expected = await ids(),
      source = await csv(tableCSV);
    assert.equal(expected.length, 10);
    await el('[data-action=save-view]').click();
    await el('dialog [name=name]').fill('Orders');
    await el('dialog [type=submit]').click();
    await el('#w-views').waitFor();
    for (const lang of ['ar', 'de', 'en']) {
      await change(lang);
      await table();
      await geometry(lang === 'ar');
      await assertText('main h1', { ar: 'الطلبات', de: 'Bestellungen', en: 'Orders' }[lang]);
      assert.equal(new URL(p.url()).searchParams.get('dir'), 'desc');
      await assertText('#w-views option[value="0"]', 'Orders');
      await el('[data-grid=reset-filters]').click();
      await el('#w-views').selectOption('0');
      await table();
      assert.deepEqual(await ids(), expected);
      assert.equal(await csv(tableCSV), source);
      await assertText(
        'td[data-key=status] .w-tag',
        { ar: 'مكتمل', de: 'Ausgeführt', en: 'Fulfilled' }[lang],
      );
      const rows = source.trim().split('\r\n');
      const raw = rows[1].slice(1, -1).split('","');
      const expectedCell = await p.evaluate(
        (raw) => [NalikaLocale.date(raw[2]), NalikaLocale.money(+raw.at(-1))],
        raw,
      );
      await assertText('td[data-key=date]', expectedCell[0]);
      await assertText('td[data-key=total]', expectedCell[1]);
      assert.equal(await el('td[data-key=channel]').count(), 0);
    }
    console.log(engine.name(), width, 'saved columns, status, sorting, IDs and CSV passed');
    for (const path of [
      'customers.html?sort=name&dir=desc&hide=seats',
      'support.html?sort=priority&dir=asc&hide=owner',
    ]) {
      await go(path + '&lang=en');
      await table();
      const initialRows = await ids(),
        initialCsv = await csv(tableCSV);
      assert.ok(initialRows.length);
      for (const lang of ['ar', 'de']) {
        await change(lang);
        await table();
        await geometry(lang === 'ar');
        assert.deepEqual(await ids(), initialRows);
        assert.equal(await csv(tableCSV), initialCsv);
        const trigger = el('button.nk-language');
        assert.ok((await trigger.getAttribute('aria-label')).includes(lang.toUpperCase()));
      }
    }
    console.log(engine.name(), width, 'customer and support sort order and CSV passed');
    await go('orders.html?lang=ar');
    await table();
    await el('[name=search]').fill('جاهز');
    await el('[data-form=filter] [type=submit]').click();
    assert.equal(new URL(p.url()).searchParams.get('search'), 'Ready');
    await assertText('td[data-key=status] .w-tag', 'جاهز');
    await el('.nk-search-trigger').click();
    await el('#nk-page-query').fill('التقارير');
    await el('#nk-search-results [href="reports.html"]').waitFor();
    await p.keyboard.press('Escape');
    if (width < 992) {
      await el('.nk-mobile-toggle').click();
      await el('#nk-mobile-sidebar[open]').waitFor();
      await p.waitForFunction(
        () => document.querySelector('#nk-mobile-sidebar').getBoundingClientRect().x > 0,
      );
      await p.keyboard.press('Escape');
      await el('#nk-mobile-sidebar').waitFor({ state: 'hidden' });
    }
    await el('.nk-settings-trigger').click();
    await el('#nk-settings[open]').waitFor();
    await p.waitForFunction(
      () => document.querySelector('#nk-settings').getBoundingClientRect().right <= innerWidth,
    );
    await p.keyboard.press('Escape');
    await el('#nk-settings').waitFor({ state: 'hidden' });
    await go('orders.html?source=demo&lang=de');
    await table();
    assert.match(await el('#dg-count').innerText(), /10\.000/);
    const demo = await ids();
    await change('ar');
    await table();
    assert.deepEqual(await ids(), demo);
    console.log(engine.name(), width, 'localized search, drawers and large order table passed');
    const dates = await p.evaluate(() => {
      const d = new Date();
      return (
        '&to=' +
        d.toISOString().slice(0, 10) +
        '&from=' +
        new Date(+d - 29 * 86400000).toISOString().slice(0, 10)
      );
    });
    for (const [report, metric] of [
      ['fulfillment', 'fulfilled'],
      ['revenue', 'paid'],
      ['support', 'unresolved'],
      ['returns', 'issued'],
    ]) {
      for (const period of ['current', 'previous']) {
        const query = 'reports.html?report=' + report + '&metric=' + metric + '&period=' + period + dates;
        let canonical;
        for (const lang of ['en', 'ar', 'de']) {
          await go(query + '&lang=' + lang);
          await geometry(lang === 'ar');
          const data = await csv('[data-action=export-report]');
          if (lang === 'en') canonical = data;
          assert.equal(data, canonical);
          const values = await p.evaluate(() =>
            [...document.querySelectorAll('.w-filter [type=date]')].map((e) => [
              e.value,
              e.parentElement.querySelector('.nk-date-value')?.textContent,
              NalikaLocale.date(e.value),
            ]),
          );
          for (const [iso, shown, formatted] of values) {
            assert.ok(dates.includes(iso));
            if (lang !== 'en') assert.equal(shown, formatted);
          }
          assert.equal(await el('main tbody tr').count(), data.trim().split('\r\n').length - 1);
        }
      }
    }
    console.log(engine.name(), width, 'four reports, both periods and ISO date filters passed');
    await go('returns.html?lang=ar&direction=ltr&theme=light');
    assert.equal(await el('html').getAttribute('dir'), 'ltr');
    await change('de', 'rtl');
    await geometry(true);
    await el('.nk-language').click();
    await p.keyboard.press('Escape');
    await el('button.nk-language:focus').waitFor();
    await go('team.html?lang=ar');
    await el('[data-action=invite]').click();
    await el('dialog[open] [type=email]').waitFor();
    assert.equal(await el('dialog[open] [name=role]').inputValue(), 'Member');
    await p.keyboard.press('Escape');
    await go('ticket.html?id=TKT-706&lang=ar');
    await el('[data-action=rt-request]').click();
    await el('[data-return-qty]').selectOption('2');
    assert.equal(
      await el('[data-return-total]').innerText(),
      await p.evaluate(() => NalikaLocale.money(156)),
    );
    await el('[data-return-qty]').selectOption('1');
    await el('dialog[open] [type=submit]').click();
    await p.waitForURL('**/returns.html?id=RET-4183-1');
    await el('[data-action=rt-receive]').waitFor();
    await change('de');
    await el('[data-action=rt-receive]').click();
    await el('dialog[open] [type=submit]').click();
    await el('[data-action=rt-credit]').waitFor();
    await change('ar');
    await el('[data-action=rt-credit]').click();
    await el('dialog[open] [type=submit]').click();
    await el('.rt-events li').nth(2).waitFor();
    await change('en');
    assert.match(await el('.rt-step').innerText(), /Return complete/);
    assert.equal(await el('.rt-events li').count(), 3);
    // The classic table loads simple-datatables from the CDN. Keep the workspace suite offline-capable.
    if (process.env.CLASSIC_TABLE === '1') {
      for (const lang of ['en', 'de', 'ar']) {
        await p.goto(root + 'data-table.html?lang=' + lang);
        await el('.datatable-input').waitFor();
        for (const [col, first, last] of [
          [4, 15, 899],
          [5, '2025-01-12', '2026-02-12'],
          [7, 120, 12500],
        ]) {
          const header = '#dataTable th:nth-child(' + col + ')';
          for (const [sort, value] of [
            ['ascending', first],
            ['descending', last],
          ]) {
            await el(header + ' button').click();
            await el(header + '[aria-sort=' + sort + ']').waitFor();
            const expected = await p.evaluate(
              ({ col, value }) =>
                col === 5
                  ? NalikaLocale.lang === 'en'
                    ? value === '2025-01-12'
                      ? 'Jan 12, 2025'
                      : 'Feb 12, 2026'
                    : NalikaLocale.date(value)
                  : NalikaLocale.money(value),
              { col, value },
            );
            await assertText('#dataTable tbody tr td:nth-child(' + col + ')', expected);
          }
        }
      }
      console.log(engine.name(), width, 'classic price, date and total sorting passed');
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, 'direction override, permissions and cross-language return passed');
  } finally {
    await b.close();
  }
}
(async () => {
  await exercise(chromium, 1440, base);
  await exercise(webkit, 390, base);
  await exercise(chromium, 320, process.env.STATIC_BASE || base);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
