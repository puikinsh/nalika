// Start the bundled preview server before running. No external requests needed.
const { chromium, webkit } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..', 'nalika');
const routes = fs
  .readdirSync(root)
  .filter(
    (name) =>
      name.endsWith('.html') && fs.readFileSync(path.join(root, name), 'utf8').includes('data-workspace='),
  );
const preview = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
const failures = new Set();
async function sweep(engine) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext();
    await context.route('**/*', (route) =>
      route.request().url().startsWith(new URL('../', preview).href) ? route.continue() : route.abort(),
    );
    const pending = [...routes];
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        const page = await context.newPage();
        page.on('pageerror', (err) => failures.add(page.url() + ' ' + err));
        page.on('response', (resp) => {
          if (resp.status() >= 400) failures.add(resp.url());
        });
        while (pending.length) {
          const file = pending.shift();
          await page.goto(preview + file);
          await page.evaluate(() => document.fonts.ready);
          for (const width of [320, 390, 768, 1024, 1280, 1440]) {
            await page.setViewportSize({ width, height: 840 });
            const issues = await page.evaluate(() => {
              const errors = [];
              if (!document.querySelector('main h1')) errors.push('missing heading');
              if (document.documentElement.scrollWidth > innerWidth + 1)
                errors.push('overflow ' + document.documentElement.scrollWidth);
              if (document.querySelectorAll('#nk-desktop-sidebar [aria-current=page]').length !== 1)
                errors.push('active route');
              const visible = (el) => el.getBoundingClientRect().width > 0;
              if (visible(document.querySelector('.nk-mobile-toggle')) !== innerWidth < 992)
                errors.push('mobile toggle');
              if (visible(document.querySelector('.nk-desktop-toggle')) !== innerWidth >= 992)
                errors.push('desktop toggle');
              for (const el of document.querySelectorAll('main .bi,.nk-topbar .bi')) {
                if (
                  visible(el) &&
                  ['none', 'normal', '""'].includes(getComputedStyle(el, '::before').content)
                )
                  errors.push(el.className);
              }
              for (const el of document.querySelectorAll(
                'main button,main .w-btn,main h1,main .w-stat,main .w-board article',
              )) {
                if (el.scrollWidth > el.clientWidth + 2 && visible(el))
                  errors.push('clipped ' + el.textContent.slice(0, 40));
              }
              return errors;
            });
            if (issues.length)
              failures.add(engine.name() + ' ' + file + ' ' + width + ' ' + issues.join(', '));
          }
        }
      }),
    );
    console.log(engine.name(), routes.length, 'pages × 6 widths');
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) await sweep(engine);
  if (failures.size) console.error([...failures].slice(0, 24));
  assert.equal(failures.size, 0);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
