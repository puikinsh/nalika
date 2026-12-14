// Start the supplied loopback server with npm run preview:returns.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
const id = 'RET-4183-1';
const detail = 'returns.html?id=' + id;
const act = (page, op) =>
  page
    .locator('[data-action="rt-' + op + '"]')
    .first()
    .click();
const submit = (page) => page.locator('#workspace-dialog [type=submit]').click();
const closed = (page) => page.locator('#workspace-dialog').waitFor({ state: 'hidden' });
const go = async (page, path) => {
  await page.goto(base + path);
  await page.locator('main h1').first().waitFor();
};
async function download(page, action = 'rt-export') {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-action="' + action + '"]').click(),
  ]);
  const source = await fs.readFile(await file.path(), 'utf8');
  return source
    .trim()
    .split('\r\n')
    .map((row) => row.slice(1, -1).split('","'));
}
async function journey(engine, width, theme) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({ viewport: { width, height: 820 }, reducedMotion: 'reduce' });
    context.setDefaultTimeout(7500);
    const errors = [];
    context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
    const p = await context.newPage();
    await require('./offline.cjs')(p.context());
    const el = (s) => p.locator(s);
    const assertText = async (s, pattern) => assert.match(await el(s).innerText(), pattern);
    const modal = '#workspace-dialog';
    const start = async (target) => {
      await submit(p);
      await p.waitForURL('**/returns.html?id=' + target);
      await el('main h1').waitFor();
    };
    const confirm = async (op) => {
      await act(p, op);
      await submit(p);
      await closed(p);
    };
    const load = (path) => go(p, path);
    const summary = async (amount) => assert.equal(await el('[data-return-total]').innerText(), amount);
    await load('ticket.html?id=TKT-706&theme=' + theme);
    await assertText('main', /ORD-4183/);
    await act(p, 'request');
    await summary('$78');
    await el('[data-return-qty]').selectOption('2');
    await summary('$156');
    await el('[data-return-qty]').selectOption('1');
    await start(id);
    await assertText('.rt-step', /Awaiting receipt/);
    await assertText('.rt-split', /38 available/);
    await assertText('.rt-split', /1 unit\b/);
    await act(p, 'receive');
    await assertText('#rt-impact', /38 → 39/);
    await el('input[value="Write-off"]').check();
    await assertText('#rt-impact', /38 → 38/);
    await el('input[value="Restock"]').check();
    await submit(p);
    await closed(p);
    await assertText('.rt-split', /39 available/);
    await assertText('.rt-step', /Ready for credit/);
    // Keep a second tab's credit dialog open through the first commit.
    const stale = await context.newPage();
    await go(stale, detail);
    await act(stale, 'credit');
    await act(p, 'credit');
    await assertText(modal, /Confirm \$78 credit/);
    await submit(p);
    await closed(p);
    await submit(stale);
    await stale.locator('[data-form=rt-credit] [role=alert]').waitFor();
    assert.match(await stale.locator('[data-form=rt-credit] [role=alert]').innerText(), /changed/);
    await stale.locator('#workspace-dialog [data-action=close]').click();
    await stale.locator('text=Return complete').first().waitFor();
    await stale.close();
    await p.reload();
    await el('.rt-step').waitFor();
    await assertText('.rt-step', /Return complete/);
    assert.equal(await el('[data-action=rt-credit]').count(), 0);
    await assertText('.rt-split', /CR-4183-1/);
    await assertText('.rt-split', /39 available/);
    assert.equal(await el('.rt-events li').count(), 3);
    await el('a[href$="#customer-credits"]').click();
    await el('.rt-balance').waitFor();
    await assertText('.rt-balance', /\$78/);
    assert.equal(await el('.rt-event strong').count(), 1);
    assert.equal(await el('.rt-event strong').innerText(), '+$78');
    assert.equal(await el('.rt-event').count(), 3);
    assert.ok(await el('#customer-credits').evaluate((e) => e.getBoundingClientRect().top < innerHeight));
    await load('inventory.html?id=SKU-108');
    assert.equal(await el('main input[name=stock]').inputValue(), '39');
    await assertText('main', /Restocked · 1 unit/);
    await load('activity-center.html?scope=returns');
    assert.equal(await el('main a[href="' + detail + '"]').count(), 3);
    await load('order-detail.html?id=ORD-4183');
    await assertText('main', /1 of 2 units available to return · \$78 credited/);
    await load('ticket.html?id=TKT-706');
    await assertText('main', /1 available to return/);
    await assertText('.rt-related', /Credited/);
    console.log(engine.name(), width, 'ticket, stock, duplicate credit, customer and activity passed');

    await load('returns.html');
    await el('[data-return-search]').fill('cr-4183-1');
    assert.equal(await el('a.rt-row').count(), 1);
    await el('[data-query][name=status]').selectOption('Credited');
    assert.equal(new URL(p.url()).searchParams.get('search'), 'cr-4183-1');
    const [header, row, ...extra] = await download(p);
    assert.equal(header[18], 'Credited USD');
    assert.equal(row[0], id);
    assert.deepEqual(row.slice(1, 4), ['TKT-706', 'ORD-4183', 'CUS-207']);
    assert.deepEqual(row.slice(10, 13), ['1', '78', '78']);
    assert.deepEqual(row.slice(14, 17), ['1', '0', 'CR-4183-1']);
    assert.equal(row[18], '78');
    assert.equal(extra.length, 0);
    await load('reports.html?report=returns&metric=issued');
    for (const period of ['current', 'previous']) {
      await el('a.w-period[href*="period=' + period + '"]').click();
      await el('.w-period.w-selected[href*="period=' + period + '"]').waitFor();
      const amount = Number((await el('.w-period.w-selected strong').innerText()).replace(/\D/g, ''));
      const [, ...rows] = await download(p, 'export-report');
      assert.equal(
        rows.reduce((sum, r) => sum + Number(r[18]), 0),
        amount,
      );
      assert.equal(rows.filter((r) => r[0] === id).length, period === 'current' ? 1 : 0);
      assert.equal(rows.length, await el('main tbody tr').count());
    }
    console.log(engine.name(), width, 'filtered and previous-period CSV reconciliation passed');
    await load('returns.html');
    await act(p, 'request');
    await el('[data-return-lookup]').fill('unknown product');
    assert.equal(await el(modal + ' [type=submit]').isDisabled(), true);
    await el('[data-return-lookup]').fill('4183');
    assert.equal(await el('[data-return-order]').inputValue(), 'ORD-4183');
    assert.equal(await el('[data-return-qty] option').count(), 1);
    await el('[data-return-ticket]').selectOption('');
    await start('RET-4183-2');
    await assertText('main', /TKT-R4183-2/);
    await confirm('flag');
    assert.equal(await el('[data-action=rt-receive]').count(), 0);
    await load('index.html');
    await el('#return-count').filter({ hasText: '4' }).waitFor();
    await el('main a[href="returns.html?exceptions=1"]').click();
    await el('a.rt-row[href$="RET-4183-2"]').click();
    await confirm('clear');
    await act(p, 'receive');
    await el('input[value="Write-off"]').check();
    await submit(p);
    await closed(p);
    await assertText('.rt-split', /39 available/);
    await confirm('credit');
    await assertText('.rt-split', /1 unit written off/);
    await load('customer-profile.html?id=CUS-207');
    await assertText('.rt-balance', /\$156/);
    await load('order-detail.html?id=ORD-4183');
    assert.equal(await el('[data-action=rt-request]').count(), 0);
    await load('returns.html?id=RET-4170-1');
    await confirm('decline');
    await assertText('.rt-step', /Return declined/);
    await load('team.html?tab=roles');
    await el('[data-preview-role]').selectOption('Viewer');
    await load('returns.html?id=RET-4174-1');
    assert.equal(await el('[data-action=rt-credit]').count(), 0);
    await assertText('.rt-step', /billing permissions/);
    await el('main [data-action=exit-preview]').click();
    await el('[data-action=rt-credit]').waitFor();
    assert.deepEqual(errors, []);
    // Start the other way round and exercise an unavailable storage write.
    await load('order-detail.html?id=ORD-4174');
    await act(p, 'request');
    assert.equal(await el('[name=order]').inputValue(), 'ORD-4174');
    await el('[data-return-ticket]').selectOption('');
    await p.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError');
      };
    });
    await submit(p);
    await assertText('[data-form=rt-request] [role=alert]', /Storage is full/);
    await p.reload();
    await el('main h1').waitFor();
    assert.equal(await el('main a[href$="RET-4174-2"]').count(), 0);
    await act(p, 'request');
    await el('[data-return-ticket]').selectOption('');
    await start('RET-4174-2');
    await assertText('main', /TKT-R4174-2/);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      width,
      'new linked ticket, exceptions, write-off, decline, permissions and order-first recovery passed',
    );
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const opts of [
    [chromium, 1440, 'dark'],
    [webkit, 390, 'light'],
    [chromium, 320, 'light'],
  ])
    await journey(...opts);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
