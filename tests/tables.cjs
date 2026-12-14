// Start the optional HTTP example with npm run preview:tables before running this suite.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';

async function exercise(engine, width, url, remote) {
  const browser = await engine.launch();
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const p = await context.newPage();
  await require('./offline.cjs')(p.context());
  const errors = [];
  p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => errors.push(e.message));
  const find = (selector) => p.locator(selector);
  const grid = (name) => find('[data-grid="' + name + '"]');
  const dialog = find('#workspace-dialog');
  const ready = () => find('#dg-content[aria-busy=false] tbody tr').first().waitFor();
  const go = async (route) => {
    await p.goto(url + route);
    await ready();
  };
  const submit = (name) => find('[data-form=' + name + '] button[type=submit]').click();
  const checkPage = () => find('[data-page-check]:visible').check();
  const pick = (id) => find('[data-row="' + id + '"]').check();
  const checkCount = async (text) => assert.equal(await find('#dg-count').textContent(), text);
  const result = async (text) => {
    await dialog.locator('[role=status]').waitFor();
    assert.equal(await dialog.locator('[role=status]').textContent(), text);
    await dialog.getByRole('button', { name: 'Done' }).click();
    await dialog.waitFor({ state: 'hidden' });
  };
  const csv = async (action) => {
    const download = p.waitForEvent('download');
    await grid(action).click();
    const file = await download;
    const rows = (await readFile(await file.path(), 'utf8')).trimEnd().split('\r\n');
    assert.equal(file.suggestedFilename(), action === 'export' ? 'orders.csv' : 'orders-selected.csv');
    return rows;
  };
  const stage = (name) => console.log(engine.name(), width, remote ? 'HTTP' : 'browser', name);
  try {
    let loseResponse = false,
      rejectPage = false,
      delayReady = false;
    const offsets = [];
    let release, started;
    const released = new Promise((resolve) => {
      release = resolve;
    });
    const waiting = new Promise((resolve) => {
      started = resolve;
    });
    if (remote)
      await p.route('**/__nalika/orders', async (route) => {
        const body = route.request().postDataJSON();
        if (body.op === 'page' && rejectPage) {
          rejectPage = false;
          return route.fulfill({ status: 503, body: 'Unavailable' });
        }
        if (body.op === 'page' && delayReady && body.q.status === 'Ready') {
          const response = await route.fetch();
          delayReady = false;
          started();
          await released;
          return route.fulfill({ response }).catch(() => {}); // The next query aborts this request.
        }
        if (body.op === 'apply') {
          offsets.push(body.offset);
          if (loseResponse) {
            loseResponse = false;
            assert.equal((await route.fetch()).status(), 200);
            return route.fulfill({ status: 503, body: 'Lost receipt' });
          }
        }
        return route.continue();
      });

    stage('paging and exports');
    await go('orders.html?source=demo');
    assert.equal(await find('#dg-mode').textContent(), remote ? 'HTTP demo' : 'Browser demo');
    await checkCount('10,000 orders');
    await find('[data-details]').first().click();
    assert.match(await dialog.innerText(), /DEMO-20000/);
    await p.keyboard.press('Escape');
    const jump = find('.dg-jump input');
    await jump.fill('1001');
    await jump.press('Enter');
    assert.equal(await jump.evaluate((input) => input.validity.rangeOverflow), true);
    await jump.fill('1000');
    await find('.dg-jump button').click();
    await ready();
    assert.equal(await find('[data-row]').last().getAttribute('data-row'), 'DEMO-10001');
    await jump.fill('1');
    await jump.press('Enter');
    await ready();
    assert.equal(await find('[data-row]').first().getAttribute('data-row'), 'DEMO-20000');
    await checkPage();
    await p.getByRole('link', { name: 'Next', exact: true }).click();
    await ready();
    await pick('DEMO-19990');
    const chosen = await csv('export-picked');
    assert.equal(chosen.length, 12);
    assert.deepEqual(
      chosen.slice(1).map((s) => s.split('"')[1]),
      Array.from({ length: 11 }, (_, i) => 'DEMO-' + (20000 - i)),
    );
    await grid('select-all').click();
    await find('[data-row=DEMO-19990]').uncheck();
    const except = await csv('export-picked');
    assert.equal(except.length, 10000);
    assert.ok(!except.some((s) => s.includes('DEMO-19990')));
    const status = find('main [name=status]');
    if (remote) {
      stage('superseded requests and retry');
      delayReady = true;
      await status.selectOption('Ready');
      await Promise.race([waiting, p.waitForSelector('.dg-empty')]);
      await status.selectOption('Processing');
      await ready();
      release();
      assert.ok((await find('td[data-key=status]').allTextContents()).every((x) => x === 'Processing'));
      rejectPage = true;
      await status.selectOption('Ready');
      await grid('retry').click();
    } else await status.selectOption('Ready');
    await ready();
    assert.ok(await find('#dg-bar').isHidden());
    await checkCount('2,858 orders');
    stage('saved source, columns, page size and order');
    await find('[data-size]').selectOption('25');
    await ready();
    if (width < 700) await find('[data-sort]').selectOption('total.desc');
    else {
      await find('th[data-key=total] a').click();
      await ready();
      await find('th[data-key=total] a').click();
    }
    await ready();
    await find('main [data-action=columns]').click();
    await dialog.locator('[name=channel]').uncheck();
    await submit('columns');
    await ready();
    await find('main [data-action=save-view]').click();
    await dialog.locator('[name=name]').fill('Ready, highest first');
    await submit('save-view');
    await ready();
    await grid('workspace').click();
    await ready();
    await checkCount('234 orders');
    await find('#w-views').selectOption('0');
    await ready();
    assert.equal(await find('tbody tr').count(), 25);
    assert.equal(await find('th[data-key=channel]').count(), 0);
    const sorted = await csv('export');
    assert.equal(sorted.shift(), '"ID","Customer","Placed","Status","Total"');
    assert.equal(sorted.length, 2858);
    assert.ok(sorted.every((s) => s.includes('"Ready"')));
    const amounts = sorted.map((s) => Number(s.split('"').at(-2)));
    assert.deepEqual(
      amounts,
      [...amounts].sort((a, b) => b - a),
    );
    stage('review, exclusions, chunked apply and reset');
    await checkPage();
    await grid('select-all').click();
    const excluded = await find('[data-row]').first().getAttribute('data-row');
    await find('[data-row]').first().uncheck();
    await grid('review').click();
    await grid('apply').waitFor();
    assert.equal(await dialog.locator('[data-target]').inputValue(), 'Fulfilled');
    assert.equal(await dialog.locator('.dg-summary b').first().textContent(), '2,857');
    loseResponse = remote;
    await grid('apply').click();
    if (remote) await dialog.getByRole('button', { name: 'Retry unfinished batch' }).click();
    await result('2,857 updated · 0 skipped · 0 failed');
    if (remote) assert.deepEqual(offsets, [0, ...Array.from({ length: 12 }, (_, i) => i * 250)]);
    await ready();
    await checkCount('1 order');
    assert.equal(await find('[data-row]').getAttribute('data-row'), excluded);
    await grid('ask-reset').click();
    await grid('reset').click();
    await dialog.waitFor({ state: 'hidden' });
    await ready();
    await checkCount('2,858 orders');

    stage('workspace isolation and conflicting edits');
    await grid('workspace').click();
    await ready();
    await checkCount('234 orders');
    await checkPage();
    await grid('review').click();
    assert.deepEqual(await dialog.locator('.dg-summary b').allTextContents(), ['9', '1']);
    const other = await context.newPage();
    await other.goto(url + 'order-detail.html?id=ORD-4201');
    await other.locator('[data-form=order] button[type=submit]').click();
    await other.locator('main').getByText('Fulfilled', { exact: true }).first().waitFor();
    await other.close();
    await grid('apply').click();
    assert.match(await dialog.locator('.dg-failures').textContent(), /ORD-4201.*changed/);
    await result('8 updated · 1 skipped · 1 failed');
    await p.reload();
    await ready();
    assert.equal(
      (await find('td[data-key=status]').allTextContents()).filter((x) => x === 'Fulfilled').length,
      9,
    );
    stage('assignment, profile and search');
    await go('support.html');
    await pick('TKT-706');
    await pick('TKT-707');
    await grid('review').click();
    await dialog.locator('[data-target]').selectOption('Avery Chen');
    await grid('apply').click();
    await result('1 updated · 1 skipped · 0 failed');
    await p.goto(url + 'customer-profile.html?id=CUS-207');
    const ticket = find('main .w-row').filter({ has: find('a[href*="TKT-706"]') });
    assert.match(await ticket.innerText(), /Avery Chen/);
    await go('customers.html');
    await pick('CUS-201');
    await grid('review').click();
    await dialog.locator('[data-target]').selectOption('Jordan Lee');
    await grid('apply').click();
    await result('1 updated · 0 skipped · 0 failed');
    await p.reload();
    await ready();
    assert.equal(await find('td[data-key=owner]').first().textContent(), 'Jordan Lee');
    await find('main [name=search]').fill('No such customer');
    await submit('filter');
    await find('.dg-empty').waitFor();
    assert.ok(await grid('export').isDisabled());
    await find('.dg-empty [data-grid=reset-filters]').click();
    await checkCount('16 customers');
    assert.deepEqual(errors, []);
    stage('passed');
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const [engine, width] of [
    [chromium, 1440],
    [webkit, 390],
  ])
    await exercise(engine, width, base, true);
  if (process.env.STATIC_BASE) await exercise(chromium, 320, process.env.STATIC_BASE, false);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
