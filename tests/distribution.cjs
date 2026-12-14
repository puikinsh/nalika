// Exercises an extracted archive. No request may leave the test server.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = new URL('../', process.env.BASE || 'http://127.0.0.1:54110/nalika/');
const local = process.env.EDITION === 'local';
const names = fs
  .readdirSync(path.join(__dirname, '..', 'nalika'))
  .filter((s) => s.endsWith('.html'))
  .sort();
const pages = ['index.html', 'documentation/index.html', ...names.map((n) => 'nalika/' + n)];
const version = require('../package.json').version;
async function verify(engine) {
  const browser = await engine.launch();
  try {
    const errors = new Set(),
      external = new Set(),
      seen = new Set();
    const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === root.origin) return route.continue();
      external.add(url.host);
      return route.abort('blockedbyclient');
    });
    context.on('response', (resp) => {
      if (resp.status() >= 400 && resp.url().startsWith(root.href))
        errors.add(resp.status() + ' ' + resp.url());
    });
    let cursor = 0;
    const width = engine === chromium ? 1366 : 390;
    const mode = engine === chromium ? 'dark' : 'light';
    function track(p) {
      p.setDefaultTimeout(7500);
      p.on('pageerror', (err) => errors.add(p.url() + ' ' + err.message));
    }
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        const p = await context.newPage();
        track(p);
        await p.setViewportSize({ width, height: 860 });
        while (cursor < pages.length) {
          const slug = pages[cursor++];
          await p.goto(new URL(slug + '?theme=' + mode, root).href);
          await p.evaluate(() => document.fonts.ready);
          await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const state = await p.evaluate(() => ({
            version: document.querySelector('[name=generator]')?.content,
            overflow: document.documentElement.scrollWidth - innerWidth,
            edition: document.documentElement.dataset.nkAssets === 'local',
            theme: document.documentElement.dataset.bsTheme,
            stale: new URL(location.href).searchParams.has('theme'),
            controls: document.querySelectorAll('.nk-language').length,
            icons: document.fonts.check('16px bootstrap-icons'),
          }));
          if (
            state.version !== 'Nalika ' + version ||
            state.edition !== local ||
            state.overflow > 2 ||
            (slug !== 'documentation/index.html' &&
              (state.stale || state.theme !== mode || state.controls !== 1))
          ) {
            errors.add(slug + ' ' + JSON.stringify(state));
          }
          seen.add(slug);
        }
        await p.close();
      }),
    );
    console.log(
      engine.name(),
      local ? 'local' : 'standard',
      seen.size,
      'pages, blocked origins',
      Array.from(external),
    );
    assert.deepEqual([...errors], []);
    assert.equal(seen.size, pages.length);
    if (local) assert.deepEqual([...external], []);
    const p = await context.newPage();
    track(p);
    await p.setViewportSize({ width, height: 860 });
    const go = (page) => p.goto(new URL('nalika/' + page, root).href);
    const el = (s) => p.locator(s);
    await p.goto(new URL('documentation/index.html#distribution', root).href);
    await el('#distribution.active').waitFor();
    await el('#distribution a[href*="data-table.html"]').first().click();
    await el('.datatable-input').fill('Wireless Mouse');
    assert.equal(await el('#dataTable tbody tr').count(), 1);
    await el('.datatable-input').clear();
    await el('.nk-table-pages button').last().click();
    assert.equal((await el('#dataTable tbody tr td').first().textContent()).trim(), '11');
    // Hold Bootstrap after the button is painted. The keyboard test must wait for actual initialization.
    let release, notify;
    const hold = new Promise((r) => (release = r)),
      pending = new Promise((r) => (notify = r));
    await p.route('**/bootstrap.bundle.min.js', async (route) => {
      notify();
      await hold;
      await route.continue();
    });
    const load = go('tabs.html?theme=light');
    const first = el('[data-bs-target="#vertGeneral"]');
    try {
      await Promise.race([
        pending,
        load.then(() => {
          throw Error('Missing delayed Bootstrap request');
        }),
      ]);
      await first.waitFor({ state: 'attached' });
      assert.equal(await first.getAttribute('aria-selected'), null);
      await p.waitForTimeout(360);
    } finally {
      release();
    }
    await load;
    await p.unroute('**/bootstrap.bundle.min.js');
    await el('[data-bs-target="#vertGeneral"][aria-selected="true"]').waitFor();
    await first.focus();
    for (const target of ['Security', 'Notify', 'Billing', 'General']) {
      await p.keyboard.press('ArrowRight');
      await el('#vert' + target + '.active').waitFor();
      await el('[data-bs-target="#vert' + target + '"][aria-selected="true"]:focus').waitFor();
    }
    await go('index.html?theme=light&lang=ar');
    await el('#curved-line-chart .nk-local-plot svg').waitFor();
    await el('#nk-chart-period').selectOption('quarter');
    await el('.nk-chart-readout summary').first().click();
    assert.equal(await el('#curved-line-chart tbody tr').count(), 4);
    const [csv] = await Promise.all([p.waitForEvent('download'), el('#nk-export-sales').click()]);
    assert.equal(
      fs
        .readFileSync(await csv.path(), 'utf8')
        .trim()
        .split('\n').length,
      5,
    );
    await el('.nk-theme-trigger').click();
    await el('[data-theme-option=Dark]').click();
    await el('html[data-bs-theme=dark]').waitFor();
    assert.equal(await el('#nk-chart-period').inputValue(), 'quarter');
    await go('index-1.html?lang=en');
    const series = el('#analyticsAudienceChart tbody tr');
    assert.equal(await series.count(), 12);
    assert.equal((await series.last().locator('td').last().textContent()).trim(), '11,800');
    await go('orders.html?lang=en&theme=light&status=Fulfilled&sort=total&dir=desc');
    await el('td[data-key=status]').first().waitFor();
    assert.match(await el('td[data-key=status]').first().innerText(), /Fulfilled/);
    assert.equal(new URL(p.url()).searchParams.get('dir'), 'desc');
    assert.equal(new URL(p.url()).searchParams.has('theme'), false);
    await go('mailbox-compose.html');
    await el('#compose-form [type=submit]:enabled').waitFor();
    assert.equal(await el('#nk-message-editor .ql-editor').count(), local ? 1 : 0);
    await go('events.html');
    await el(local ? '.fc-view-harness' : '.nk-agenda button')
      .first()
      .waitFor();
    await el('#btnAddEvent').click();
    await el('#newEventTitle').fill('Review returns');
    await el('#btnSaveEvent').click();
    await el('#createEventModal').waitFor({ state: 'hidden' });
    await el('#calendarPro').getByText('Review returns', { exact: true }).first().click();
    await el('#btnDeleteEvent').click();
    await el('#eventDetailModal').waitFor({ state: 'hidden' });
    await el('#catWork').uncheck();
    await el('#catWork').check();
    assert.equal(await el('#calendarPro').getByText('Review returns', { exact: true }).count(), 0);
    await go('advance-form-element.html');
    await el(local ? '#slider-basic .noUi-handle' : '#slider-basic input[type=range]').waitFor();
    await el(local ? '.pickr button' : '#pickr-1 input[type=color]')
      .first()
      .waitFor();
    await go('notifications.html');
    await el('#basicSuccessNoDelay').click();
    await el('.nk-notice').waitFor();
    await p.keyboard.press('Escape');
    assert.equal(await el('.nk-notice').count(), 0);
    await go('line-charts.html');
    if (local) await p.waitForFunction(() => window.Chart && Object.keys(Chart.instances).length);
    else await el('.nk-example-values table').first().waitFor();
    await go('images-cropper.html');
    if (local) await p.waitForFunction(() => !!customElements.get('cropper-canvas'));
    else await el('img[alt="Crop Image"]').waitFor();
    await go('code-editor.html');
    await el(local ? '.CodeMirror' : 'textarea#code1')
      .first()
      .waitFor();
    await go('google-map.html');
    if (local) await el('main output').waitFor();
    if (local) assert.deepEqual([...external], []);
    assert.deepEqual([...errors], []);
    console.log(
      engine.name(),
      'guide, delayed keyboard tabs, charts, controls, calendar and theme links passed',
    );
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) await verify(engine);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
