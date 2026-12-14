// Check the common shell and demo protections on legacy pages without third-party scripts.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
async function test(engine) {
  const browser = await engine.launch();
  try {
    const p = await browser.newPage({ reducedMotion: 'reduce' });
    p.setDefaultTimeout(4500);
    await p.route('**/*', (r) =>
      r.request().url().startsWith(new URL('../', base).href) ? r.continue() : r.abort(),
    );
    for (const slug of [
      'index',
      'analytics',
      'product-cart',
      'mailbox',
      'mailbox-compose',
      'modals',
      'events',
      'data-table',
      'product-list',
      'widgets',
    ]) {
      await p.goto(base + slug + '.html');
      for (const width of [320, 390, 575, 576, 768, 991, 992, 1366]) {
        await p.setViewportSize({ width, height: 800 });
        await p.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
        );
        const check = await p.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          desktop: document.querySelector('.nk-desktop-toggle').offsetWidth > 0,
          mobile: document.querySelector('.nk-mobile-toggle').offsetWidth > 0,
        }));
        assert.deepEqual(
          check,
          { overflow: false, desktop: width >= 992, mobile: width < 992 },
          slug + ' ' + width + ' ' + JSON.stringify(check),
        );
        if (width === 390) {
          await p.click('.nk-mobile-toggle');
          await p.waitForSelector('#nk-mobile-sidebar[open]');
          await p.keyboard.press('Escape');
          await p.waitForSelector('#nk-mobile-sidebar', { state: 'hidden' });
          await p.click('.nk-search-trigger');
          await p.fill('#nk-page-query', 'Kanban');
          assert.equal(
            await p.locator('#nk-search-results a').first().getAttribute('href'),
            'kanban-board.html',
          );
          await p.keyboard.press('Escape');
          await p.waitForSelector('#nk-page-finder', { state: 'hidden' });
        }
      }
    }
    for (const file of ['login', 'product-payment']) {
      await p.goto(base + file + '.html');
      const form = p.locator(file === 'login' ? '#loginForm' : '.payment-form').first();
      const before = p.url();
      const requests = [];
      const handler = (r) => requests.push(r.url());
      p.on('request', handler);
      await form.evaluate((el) => {
        el.noValidate = true;
        el.requestSubmit();
      });
      await p.waitForTimeout(100);
      assert.equal(p.url(), before);
      assert.deepEqual(requests, []);
      p.off('request', handler);
    }
    console.log(engine.name(), '80 legacy layouts, menus, search and form protections passed');
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) await test(engine);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
