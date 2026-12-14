// Start the preview first.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';

async function run(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await require('./offline.cjs')(page.context());
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const find = (selector) => page.locator(selector).first();
    const box = async (selector) => {
      const node = find(selector);
      await node.waitFor();
      return node.boundingBox();
    };
    for (const [mode, width] of [['light', 320], ['dark', 390], ['light', 768], ['dark', 1024], ['light', 1440]]) {
      const note = `${engine.name()} ${mode} ${width}`;
      await page.setViewportSize({ width, height: 900 });
      async function visit(name) {
        await page.goto(`${base}${name}.html?theme=${mode}`, { waitUntil: 'domcontentloaded', timeout: 35000 });
        await page.waitForSelector('h1:visible');
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('h1:visible').count(), 1, name);
        assert.equal(await page.evaluate(() => document.documentElement.dataset.bsTheme), mode);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${note} ${name} overflow`);
      }
      async function aligned(a, b) {
        const [left, right] = await Promise.all([box(a), box(b)]);
        assert.ok(Math.abs(left.height - right.height) <= 1 && Math.abs(left.y - right.y) <= 1,
          `${note} ${a} ${b} ${JSON.stringify([left, right])}`);
      }
      await visit('data-table');
      await find('.datatable-input').waitFor();
      if (width >= 768) await aligned('.datatable-dropdown select', '.datatable-input');
      else assert.ok((await box('.datatable-input')).width > 210);
      await visit('basic-form-element');
      assert.ok((await box('#basicTextarea')).height > 90);
      assert.ok((await box('#allTextarea')).height > 70);
      const badEdges = await page.locator('.input-group > :is(.form-control,.btn,.input-group-text)').evaluateAll(fields =>
        fields.filter(el => {
          const s = getComputedStyle(el);
          return (el.previousElementSibling && s.borderTopLeftRadius !== '0px') ||
            (el.nextElementSibling && s.borderTopRightRadius !== '0px');
        }).length);
      assert.equal(badEdges, 0);
      if (width >= 768) await aligned('#inlineUsername', '#inlinePreference');
      await visit('password-meter');
      await aligned('#pwd2', '#togglePwd2');
      if (width >= 768) {
        await aligned('#pwd1', '#pwd2');
        await aligned('#pwd3', '#pwd4');
      }
      await find('#togglePwd2').click();
      assert.equal(await find('#pwd2').getAttribute('type'), 'text');
      await visit('tabs');
      assert.ok((await box('#profile-name')).width >= 190);
      await find('label[for="profile-name"]').click();
      assert.ok(await find('#profile-name').evaluate(e => e === document.activeElement));
      const first = find('[data-bs-target="#vertGeneral"]');
      await page.waitForSelector('[data-bs-target="#vertGeneral"][aria-selected="true"]');
      await first.focus();
      for (const id of ['Security', 'Notify', 'Billing', 'General']) {
        await page.keyboard.press('ArrowRight');
        await find(`#vert${id}.active`).waitFor();
      }
      await visit('orders');
      if (width >= 1024) await aligned('form.w-filter input[type=search]', 'form.w-filter select');
      if (width <= 390) assert.ok(await find('form.w-filter select').evaluate(e => parseFloat(getComputedStyle(e).fontSize) >= 16));
      await visit('alerts');
      const close = find('.nk-alert-dismissible .btn-close');
      assert.ok(await close.evaluate(e => getComputedStyle(e).filter === 'none' && e.offsetWidth >= 36));
      const alerts = page.locator('.nk-alert-dismissible');
      const n = await alerts.count();
      await close.click();
      await page.waitForFunction(count => document.querySelectorAll('.nk-alert-dismissible').length === count - 1, n);
      await visit('modals');
      await find('main [data-bs-toggle=dialog]').click();
      const dismiss = find('main dialog[open] .btn-close');
      await dismiss.waitFor();
      assert.ok(await dismiss.evaluate(e => getComputedStyle(e).filter === 'none' && e.offsetWidth >= 36));
      await dismiss.click();
      await page.waitForSelector('main dialog[open]', { state: 'hidden' });
      await visit('product-payment');
      for (const tab of await page.locator('#myTab4 button').all()) {
        await tab.click();
        const panel = await tab.getAttribute('data-bs-target');
        await find(panel + '.active').waitFor();
        assert.equal(await page.locator('#myTab4 button.active').count(), 1);
        assert.ok(await find(panel).evaluate(el => [...el.querySelectorAll('input,select')].every(e => e.labels.length)));
        await find(panel + ' form').evaluate(form => { form.noValidate = true; form.requestSubmit(); });
        assert.match(await find(panel + ' [data-result]').textContent(), /Demo complete/);
      }
      await visit('product-list');
      await find('#catalog-search').fill('Studio Headphones');
      const items = page.locator('#catalog-items tr');
      assert.equal(await items.count(), 1);
      await find('#catalog-items [data-remove]').click();
      assert.equal(await items.count(), 0);
      await find('#catalog-undo').click();
      await find('#catalog-items a').click();
      await page.waitForFunction(() => document.getElementById('item-name')?.value === 'Studio Headphones');
      await find('#item-price').fill('23');
      await find('#editor-pictures').click();
      await find('[name=picture][value="6"]').check();
      await find('#editor-details').click();
      await find('#catalog-form button[type=submit]').click();
      await find('#catalog-search').fill('Studio Headphones');
      assert.match(await items.first().innerText(), /23\.00/);
      await visit('product-detail');
      await page.evaluate(() => sessionStorage.removeItem('nalika.demo-cart.v1'));
      await find('[value="sand"]').check();
      await find('#item-qty').fill('2');
      await find('#product-options button').click();
      assert.match(await find('#added-message').textContent(), /440\.00/);
      await find('.nk-item-buy a').click();
      const summary = find('#cart-summary');
      await summary.waitFor();
      assert.equal(await summary.textContent(), '11 items · $440.00');
      const row = '[data-id="sand"]';
      if (width >= 768) await aligned(row + ' input', row + ' [data-edit]');
      await aligned(row + ' [data-edit]', row + ' [data-remove]');
      await find(row + ' [data-edit]').click();
      assert.ok(await find(row + ' input').evaluate(e => document.activeElement === e));
      await find(row + ' input').fill('3');
      assert.equal(await summary.textContent(), '12 items · $590.00');
      await find(row + ' input').fill('0');
      await page.keyboard.press('Tab');
      assert.equal(await find(row + ' input').inputValue(), '3');
      await find(row + ' [data-remove]').click();
      assert.equal(await summary.textContent(), '9 items · $140.00');
      await find('#cart-undo').click();
      await page.reload();
      await find(row).waitFor();
      assert.equal(await summary.textContent(), '12 items · $590.00');
      for (const step of [2,3,4]) {
        await find(`#step${step-1} [data-cart-target="#step${step}-tab"]`).click();
        await find(`#step${step}.active`).waitFor();
        if (step === 2) await find('#delivery-fname').fill('Example');
        if (step === 3) await find('#cart-cvv').fill('000');
      }
      await page.waitForFunction(() => ['delivery-fname','cart-cvv'].every(id => !document.getElementById(id).value));
      await find('#step1-tab').click();
      while (await page.locator('#cart-rows [data-remove]').count()) await find('#cart-rows [data-remove]').click();
      assert.equal(await find('#step2-tab').isDisabled(), true);
      await find('#cart-reset').click();
      assert.equal(await summary.textContent(), '9 items · $140.00');
      assert.deepEqual(errors, []);
      console.log(note, 'controls, tabs, dismissals and shopping journey passed');
    }
  } finally {
    await browser.close();
  }
}

(async () => {
  for (const engine of [chromium, webkit]) await run(engine);
})().catch(error => { console.error(error); process.exitCode = 1; });
