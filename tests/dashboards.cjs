// Start the bundled preview first. Exercises public demo interactions in a fresh context.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';

async function run(engine) {
  const browser = await engine.launch();
  try {
    const p = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const visit = name => p.goto(base + name + '.html', { waitUntil: 'domcontentloaded', timeout: 35000 });
    const check = (condition, name) => assert.ok(condition, engine.name() + ' ' + name);
    await visit('index');
    await p.locator('#store-products a').first().waitFor();
    assert.equal(await p.locator('#store-orders tr').count(), 5);
    for (const measure of ['sales', 'orders']) {
      await p.selectOption('#sales-measure', measure);
      let monthly;
      for (const unit of ['month', 'quarter']) {
        await p.selectOption('#nk-chart-period', unit);
        const [download] = await Promise.all([p.waitForEvent('download'), p.click('#nk-export-sales')]);
        const csv = await fs.readFile(await download.path(), 'utf8');
        const [header, ...rows] = csv.trim().split(/\r?\n/).map(x => x.split(','));
        assert.equal(header[0].toLowerCase(), unit);
        assert.equal(header[1], measure === 'sales' ? 'Gross sales' : 'Orders');
        assert.equal(rows.length, unit === 'month' ? 12 : 4);
        const values = rows.map(row => row.slice(1).map(Number));
        if (unit === 'month') monthly = values;
        else values.forEach((row, i) => row.forEach((n, j) =>
          assert.equal(n, monthly.slice(i * 3, i * 3 + 3).reduce((s, m) => s + m[j], 0))));
        for (const [j, label] of header.slice(1).entries()) {
          const value = await p.locator('#store-totals article').filter({ hasText: label }).locator('.nk-metric-value').textContent();
          assert.equal(Number(value.replace(/[$,]/g, '')), values.reduce((s, m) => s + m[j], 0));
        }
      }
    }
    await p.locator('#store-products a').first().click();
    await p.fill('#item-name', 'Alpine travel camera');
    await p.click('#catalog-form [type=submit]');
    await p.waitForURL('**/product-list.html');
    await visit('index');
    await p.getByText('Alpine travel camera').waitFor();
    await p.locator('#store-orders td:first-child a').first().click();
    await p.waitForURL('**/order-detail.html?id=ORD-4201');
    await visit('index-3');
    const task = p.locator('[data-task="TSK-401"]');
    await task.locator('select').selectOption('Done');
    await p.locator('#task-feedback').getByText(/moved to Done/).waitFor();
    await p.reload();
    await task.waitFor();
    assert.equal(await task.locator('select').inputValue(), 'Done');
    const before = await p.textContent('#schedule-range');
    await p.click('[data-week="1"]');
    assert.notEqual(await p.textContent('#schedule-range'), before);
    await p.click('[data-week="-1"]');
    assert.equal(await p.textContent('#schedule-range'), before);
    const grip = task.locator('.bi-grip-vertical');
    const target = p.locator('.dash-lane').first().locator('ul');
    await grip.scrollIntoViewIfNeeded();
    const a = await grip.boundingBox(), b = await target.boundingBox();
    await p.mouse.move(a.x + 7, a.y + 7);
    await p.mouse.down();
    await p.mouse.move(b.x + 30, b.y + 30, { steps: 28 });
    await p.waitForTimeout(140);
    await p.mouse.up();
    await p.locator('#task-feedback').getByText(/moved to To do/).waitFor();
    await p.reload();
    assert.equal(await task.locator('select').inputValue(), 'To do');
    console.log(engine.name(), 'CSV, catalog, orders, deadline navigation and persistent task moves passed');
    for (const name of ['index', 'index-1', 'index-3', 'analytics', 'widgets']) {
      await visit(name);
      for (const width of [320, 375, 390, 576, 768, 991, 992, 1024, 1152, 1280, 1366, 1440, 1920]) {
        await p.setViewportSize({ width, height: 900 });
        await p.waitForTimeout(240);
        const defects = await p.evaluate(() => {
          const result = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) result.push('viewport');
          if (document.querySelectorAll('h1').length !== 1) result.push('h1');
          if (document.querySelector('main a[href="#"]')) result.push('dead action');
          const boxes = document.querySelectorAll('.dash-panel,.dash-tile,.nk-metric,.dash-row,.dash-task,.dash-controls,.dash-week,.dash-list li,.dash-chart');
          for (const node of boxes) {
            if (node.scrollWidth > node.clientWidth + 2 && getComputedStyle(node).overflowX !== 'auto')
              result.push([node.id || node.className, node.scrollWidth, node.clientWidth]);
          }
          for (const tile of document.querySelectorAll('.dash-tile')) {
            const delta = tile.querySelector('.dash-trend'), spark = tile.querySelector('.dash-mini');
            if (!delta || !spark) continue;
            const right = Math.max(...[...delta.children].filter(c => getComputedStyle(c).position !== 'absolute').map(c => c.getBoundingClientRect().right));
            if (right > spark.getBoundingClientRect().left) result.push('trend collision');
          }
          return result;
        });
        check(!defects.length, [name, width, JSON.stringify(defects)].join(' '));
      }
      console.log(engine.name(), name, '13 widths passed');
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
(async () => { for (const engine of [chromium, webkit]) await run(engine); })().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
