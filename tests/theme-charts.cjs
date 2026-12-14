// Optional integration test. Start npm run preview and allow the chart libraries to load from the CDN.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
const pages = [
  'index', 'index-1', 'index-3', 'analytics', 'c3', 'sparkline', 'rounded-chart',
  'area-charts', 'bar-charts', 'line-charts',
];

async function verify(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => errors.push([page.url(), error.message]));
    page.on('requestfailed', request => {
      if (request.url().startsWith(base) && request.failure().errorText !== 'net::ERR_ABORTED')
        console.warn('Local asset failed', request.url(), request.failure().errorText);
    });
    for (const slug of pages) {
      await page.goto(base + slug + '.html?theme=dark', { waitUntil: 'domcontentloaded', timeout: 30000 });
      const svg = slug.startsWith('index') || slug === 'analytics';
      if (svg) await page.locator('.apexcharts-svg').first().waitFor();
      else await page.waitForFunction(() => window.Chart && Object.keys(Chart.instances).length);
      if (slug === 'index') await page.locator('#nk-chart-period').selectOption('quarter');

      for (const choice of ['Light', 'Dark', 'Light']) {
        await page.locator('.nk-theme-trigger').click();
        await page.locator('[data-theme-option="' + choice + '"]').click();
        await page.locator('html[data-bs-theme="' + choice.toLowerCase() + '"]').waitFor();
        const light = choice === 'Light';
        if (slug === 'index') {
          const stroke = light ? '#00967c' : '#66e4c3';
          await page.locator('#curved-line-chart path[stroke="' + stroke + '" i]').first().waitFor({ state: 'attached' });
          assert.equal(await page.locator('#nk-chart-period').inputValue(), 'quarter');
          assert.match(await page.locator('#curved-line-chart .apexcharts-xaxis-texts-g').first().textContent(), /Q4/);
        } else if (slug === 'analytics') {
          await page.waitForFunction(() => document.querySelectorAll('.nk-statistics .apexcharts-svg').length === 8);
        } else if (svg) {
          await page.locator('.apexcharts-svg').first().waitFor();
        } else {
          const color = light ? '#52657e' : '#8e8e8e';
          assert.equal(await page.evaluate(() => Chart.defaults.color), color);
          assert.ok(await page.evaluate(() => Object.values(Chart.instances).every(c => c.width && c.height)));
        }
      }

      if (slug === 'index-1') {
        for (const width of [1440, 1400, 992, 576, 390, 375, 320, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          const fits = await page.locator('.nk-metric-tile .nk-metric-value').evaluateAll(values =>
            values.length === 6 && values.every(el => el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1),
          );
          assert.ok(fits, 'Analytics values at ' + width);
        }
      }
      assert.deepEqual(errors, [], slug);
      console.log(engine.name(), slug, 'chart switching passed');
    }
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit]) await verify(engine);
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
