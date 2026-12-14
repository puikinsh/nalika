const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const site = process.argv[2] || 'https://127.0.0.1:54149/';
const live = site.startsWith('https');
assert(live && ['127.0.0.1', 'nalika-demo.colorlib.com'].includes(new URL(site).hostname));
async function run() {
  const browsers = await Promise.all([chromium.launch(), webkit.launch()]);
  try {
    const pages = await Promise.all(
      browsers.map((b, i) =>
        b.newPage({
          ignoreHTTPSErrors: site === 'https://127.0.0.1:54149/',
          viewport: i ? { width: 390, height: 844 } : { width: 1400, height: 940 },
          reducedMotion: 'reduce',
        }),
      ),
    );
    const errors = [];
    for (const [i, p] of pages.entries()) {
      p.setDefaultTimeout(11000);
      p.on('response', (r) => {
        if (r.status() >= 400) console.log(i, r.status(), new URL(r.url()).pathname);
      });
      p.on('pageerror', (e) => errors.push(e.message));
      const response = await p.goto(site);
      assert(response.ok(), 'login document ' + response.status());
      assert.match(response.headers()['cache-control'], /no-store/);
      await p.waitForSelector('.demo-value code');
      assert(
        await p.evaluate(
          () =>
            window.isSecureContext &&
            ['email', 'password'].every(
              (key) =>
                document.querySelector('[name="' + key + '"]').value ===
                document.querySelector('[data-credential="' + key + '"]').textContent,
            ),
        ),
      );
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      await p.getByRole('button', { name: 'Sign in', exact: true }).click();
      await p.waitForSelector('[data-row="4201"]');
      console.log(i, 'signed in');
      if (live)
        assert(
          (await p.context().cookies()).some(
            (c) => c.name === '__Host-nalika-example' && c.secure && c.httpOnly && c.sameSite === 'Strict',
          ),
        );
      for (const kind of ['customers', 'inventory', 'returns', 'tickets']) {
        await p.click('a[href="#' + kind + '"]');
        await p.waitForSelector('button.record[data-action="' + kind + '"]');
      }
      await p.click('button.record[data-id="706"]');
      await p.waitForSelector('[data-action=request-return]');
    }
    const [a, b] = pages;
    await a.click('button[data-action=request-return]');
    await a.getByRole('button', { name: 'Request return', exact: true }).click();
    await a.getByRole('button', { name: 'Confirm receipt' }).click();
    await a.getByRole('button', { name: 'Issue $78.00 credit', exact: true }).click();
    await a.waitForSelector('dialog .badge-Credited');
    await a.click('dialog [data-action=customers]');
    await a.waitForSelector('dialog .related');
    assert((await a.locator('dialog').innerText()).includes('$78.00'));
    async function stock(p) {
      return await p.evaluate(async () => (await (await fetch('/api/inventory/108')).json()).item.stock);
    }
    assert.equal(await stock(a), 39);
    assert.equal(await stock(b), 38);
    await b.reload();
    await b.click('button.record[data-id="706"]');
    await b.waitForSelector('[data-action=request-return]');
    await a.keyboard.press('Escape');
    await a.click('a[href="#team"]');
    await a.click('[data-action=member]');
    await a.selectOption('dialog select[name=role]', 'Viewer');
    await a.click('dialog button[type=submit]');
    await a.waitForSelector('dialog', { state: 'hidden' });
    await a.click('a[href="#account"]');
    await a.waitForSelector('.item .label');
    console.log('Case, partial receipt, stock, credit, visitor isolation, sample role and account passed');
    for (const p of pages) {
      await p.keyboard.press('Escape');
      await p.click('[data-action=logout]:visible');
      await p.waitForSelector('.demo-value code');
      assert.equal(await p.evaluate(async () => (await fetch('/api/orders')).status), 401);
    }
    await a.getByRole('button', { name: 'Sign in', exact: true }).click();
    await a.waitForSelector('[data-row="4201"]');
    assert.equal(await stock(a), 38);
    await a.click('[data-action=logout]:visible');
    await a.waitForSelector('.demo-value code');
    assert.deepEqual(errors, []);
    console.log('Fresh login reset passed, expected two 401 responses after logout');
  } finally {
    await Promise.all(browsers.map((b) => b.close()));
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 600));
  process.exitCode = 1;
});
