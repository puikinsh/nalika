// Exercise both launch paths and prove that the real workspace and other tasks survive a reset.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
const root = new URL('../', base);
const gallery = root.href + 'index.html';
async function run(engine) {
  const b = await engine.launch();
  try {
    const { examples, exampleUrl } = await import('../nalika/js/workspace/examples.mjs');
    const p = await b.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    const errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.on('response', (resp) => {
      if (resp.status() >= 400 && resp.url().startsWith(root.href)) errors.push(resp.url());
    });
    await require('./offline.cjs')(p.context());
    p.setDefaultTimeout(7500);
    const el = (s) => p.locator(s);
    const click = (s) => el(s).first().click();
    const wait = (s) => el(s).first().waitFor();
    const go = async (url) => {
      await p.goto(url);
      await wait('main h1');
    };
    const layout = async () => {
      await p.evaluate(() => document.fonts.ready);
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Page overflow at ' + p.url() + ' ' + p.viewportSize().width,
      );
    };
    for (const [width, lang, theme] of [
      [320, 'ar', 'light'],
      [390, 'en', 'dark'],
      [768, 'de', 'light'],
      [1024, 'ar', 'dark'],
      [1366, 'en', 'light'],
      [1440, 'en', 'dark'],
    ]) {
      await p.setViewportSize({ width, height: 860 });
      await go(gallery + '?lang=' + lang + '&theme=' + theme);
      await layout();
      assert.equal(await el('.g-pickers button.nk-icon-button').count(), 2);
      assert.equal(await el('.g-card').count(), 4);
      assert.equal(await el('html').getAttribute('dir'), lang === 'ar' ? 'rtl' : 'ltr');
      assert.equal(await el('.g-meter span').count(), 4);
      if (lang !== 'en')
        assert.doesNotMatch(
          await el('main').innerText(),
          /Workflow gallery|Order fulfillment|Support triage|of 4 completed/,
        );
      for (const item of examples) {
        const card = el('#' + item.key);
        assert.equal(await card.locator('a').getAttribute('href'), 'nalika/' + exampleUrl(item));
        assert.ok(
          await card.evaluate((node) => {
            const zoom = node.querySelector('button').getBoundingClientRect();
            const pic = node.querySelector('.g-mat').getBoundingClientRect();
            const copy = node.querySelector('.g-caption div').getBoundingClientRect();
            return zoom.top >= pic.bottom - 1 && (zoom.left >= copy.right - 1 || zoom.right <= copy.left + 1);
          }),
          'Zoom button overlaps ' + item.key + ' at ' + width,
        );
      }
      await el('#fulfillment .g-zoom').focus();
      await p.keyboard.press('Enter');
      await wait('#g-viewer[open]');
      for (const item of examples) {
        const img = el('.g-image img:visible');
        await img.evaluate((i) => i.decode());
        assert.ok(
          (await img.evaluate((i) => i.currentSrc)).endsWith(
            item.key + (width <= 760 ? '-phone-' : '-') + theme + '.png',
          ),
        );
        assert.ok((await el('#g-source').getAttribute('href')).endsWith('/' + item.source));
        assert.ok((await el('#g-viewer .g-primary').getAttribute('href')).endsWith(exampleUrl(item)));
        assert.ok(await el('#g-viewer').evaluate((v) => v.scrollWidth <= v.clientWidth + 1));
        await p.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
      }
      await p.keyboard.press('Escape');
      await wait('#fulfillment .g-zoom:focus');
      if ([320, 768, 1024, 1440].includes(width))
        for (const item of examples) {
          await go(base + exampleUrl(item));
          await wait('.ex-guide[data-complete=false]');
          await layout();
        }
    }
    console.log(engine.name(), 'gallery, preview images, RTL and keyboard passed');
    await p.setViewportSize({ width: engine === chromium ? 1366 : 390, height: 844 });
    await go(gallery + '?lang=en&theme=' + (engine === chromium ? 'dark' : 'light'));
    await click('.g-top .nk-theme-trigger');
    await click('[data-theme-option=Light]');
    await wait('html[data-bs-theme=light] #fulfillment img.light:visible');
    await click('.g-note a');
    await wait('#examples.active');
    assert.equal(await el('#examples ol a[href*="example="]').count(), 4);
    await click('#examples .lead a');
    await wait('.g-launch');
    // Simulate records in use and a non-admin role outside the exercises.
    const snapshot = await p.evaluate(() => {
      localStorage.setItem('nalika.workspaces.v13.views.orders', '[{"name":"Keep my view"}]');
      localStorage.setItem(
        'nalika.workspaces.v13.change.12345.a',
        JSON.stringify({
          kind: 'orders',
          id: 'ORD-4201',
          fields: { status: 'Cancelled' },
          time: 12345,
          title: 'Prior change',
        }),
      );
      sessionStorage.setItem('nalika.demo.previewRole', 'Viewer');
      return { ...localStorage };
    });
    const back = async (count) => {
      await click('.ex-title a');
      await wait('.g-launch');
      await p.waitForFunction((n) => document.querySelectorAll('.g-meter .is-done').length === n, count);
      assert.equal(await el('.g-done:visible').count(), count);
      assert.deepEqual(await p.evaluate(() => ({ ...localStorage })), snapshot);
      assert.equal(await p.evaluate(() => sessionStorage.getItem('nalika.demo.previewRole')), 'Viewer');
    };
    const submit = (kind) => click('[data-form="' + kind + '"] [type=submit]');
    const success = async () => {
      await wait('.ex-guide[data-complete=true]');
      await layout();
    };
    const reset = async () => {
      await click('[data-action=reset-example]');
      await wait('#workspace-dialog[open] [data-form=reset-example]');
      await p.keyboard.press('Escape');
      await success();
      await click('[data-action=reset-example]');
      await Promise.all([p.waitForEvent('load'), submit('reset-example')]);
      await wait('.ex-guide[data-complete=false]');
    };
    await click('#fulfillment .g-launch');
    await wait('[data-form=order]');
    await submit('order');
    await success();
    await p.reload();
    await success();
    await wait('[data-action=rt-new],.w-tag.good');
    assert.equal(await el('[data-form=order]').count(), 0);
    await back(1);
    await click('#follow-up .g-zoom');
    await click('#g-viewer .g-primary');
    await el('.ex-form [name=name]').fill('Confirm pickup Tuesday');
    await submit('follow');
    await success();
    await wait('.w-row b:text-is("Confirm pickup Tuesday")');
    await back(2);
    await click('#triage .g-launch');
    await el('[data-form=ticket] [name=owner]').selectOption({ index: 1 });
    await submit('ticket');
    await wait('.ex-guide[data-complete=false]');
    await el('[data-form=ticket] [name=status]').selectOption('In progress');
    await submit('ticket');
    await success();
    await click('.ex-guide .w-primary');
    await wait('.w-period');
    await click('.w-stat[href*="metric=paid"]');
    await wait('.ex-guide .w-tools a[href*="metric=retention"]');
    await click('.ex-guide .w-tools a[href*="metric=retention"]');
    await click('.w-period[href*="period=previous"]');
    await success();
    const [file] = await Promise.all([p.waitForEvent('download'), click('[data-action=export-report]')]);
    assert.match(file.suggestedFilename(), /^revenue-retention-previous-/);
    const csv = await fs.readFile(await file.path(), 'utf8');
    assert.equal(csv.trim().split('\n').length - 1, await el('main tbody tr').count());
    await back(4);
    let count = 4;
    for (const item of examples) {
      await click('#' + item.key + ' .g-launch');
      await success();
      await reset();
      if (item.key === 'fulfillment')
        assert.equal(await el('[data-form=order] select').inputValue(), 'Fulfilled');
      if (item.key === 'follow-up')
        assert.equal(await el('.ex-form [name=name]').inputValue(), 'Confirm the desk light return');
      if (item.key === 'triage')
        assert.equal(await el('[data-form=ticket] [name=owner]').inputValue(), 'Unassigned');
      if (item.key === 'retention') assert.equal(new URL(p.url()).searchParams.get('period'), null);
      await back(--count);
    }
    for (const route of ['index.html', 'workspace-home.html']) {
      await go(base + route);
      await click('main a[href="../index.html"]');
      await wait('#examples .g-launch');
      assert.equal(await p.evaluate(() => scrollY), 0);
      assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY');
    }
    await el('.nk-skip-link').focus();
    await p.keyboard.press('Enter');
    await wait('#examples:focus');
    await go(base + 'order-detail.html?id=ORD-4201');
    await wait('.w-preview');
    assert.match(await el('main').innerText(), /Cancelled/);
    assert.equal(await el('.ex-guide').count(), 0);
    const fresh = await b.newPage();
    await require('./offline.cjs')(fresh.context());
    await fresh.addInitScript(() =>
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new Error('Storage disabled');
        },
      }),
    );
    fresh.setDefaultTimeout(6500);
    await fresh.goto(base + exampleUrl(examples[0]));
    await fresh.click('[data-form=order] button[type=submit]');
    await fresh.locator('.ex-guide[data-complete=true] small').waitFor();
    await fresh.close();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      'completed and reset all four examples, verified real storage, CSV and disabled storage',
    );
  } finally {
    await b.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) await run(engine);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
