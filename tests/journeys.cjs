const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
async function test(engine, width) {
  const browser = await engine.launch();
  const context = await browser.newContext({ viewport: { width, height: 860 } });
  const p = await context.newPage();
  await require('./offline.cjs')(p.context());
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  p.setDefaultTimeout(4500);
  const go = async (file) => {
    await p.goto(base + file);
    await p.locator('main h1').first().waitFor();
  };
  const get = (selector) => p.locator(selector).first();
  const click = (selector) => get(selector).click();
  const action = (name) => click('[data-action="' + name + '"]');
  const submit = (name) => click('[data-form="' + name + '"] button[type="submit"]');
  const select = (key, val) => get('main [name="' + key + '"]').selectOption(val);
  const visible = async (text) => {
    await p.locator('main').getByText(text, { exact: true }).first().waitFor();
  };
  const csv = async () => {
    const [file] = await Promise.all([p.waitForEvent('download'), action('export-report')]);
    const lines = (await fs.readFile(await file.path(), 'utf8')).trim().split('\r\n');
    const ids = await p.locator('main tbody tr td:first-child').allTextContents();
    assert.equal(lines.length, ids.length + 1);
    ids.forEach((s, i) => assert.ok(s.includes(lines[i + 1].split(',')[0].replaceAll('"', ''))));
  };
  try {
    await go('workspace-home.html');
    if (width < 992) {
      await click('.nk-mobile-toggle');
      await get('#nk-mobile-sidebar[open]').waitFor();
      await click('#nk-mobile-sidebar [data-bs-dismiss]');
      await get('#nk-mobile-sidebar').waitFor({ state: 'hidden' });
    } else {
      await click('.nk-desktop-toggle');
      await get('.nk-sidebar').waitFor({ state: 'hidden' });
      await click('.nk-desktop-toggle');
    }
    await click('.nk-search-trigger');
    await get('#nk-page-query').fill('CUS-207');
    await click('#nk-search-results a');
    await visible('Slate Logistics');
    await action('invoice');
    await get('#workspace-dialog .w-print').waitFor();
    await action('close');
    await action('assign');
    await get('#workspace-dialog [name="owner"]').selectOption('Avery Chen');
    await submit('assign');
    assert.match(await get('main').innerText(), /TKT-706 · Avery Chen/);
    await action('follow');
    await get('#workspace-dialog [name="name"]').fill('Review new contract');
    await submit('follow');
    await visible('Review new contract');
    await go('follow-ups.html');
    await visible('Review new contract');
    await action('complete');
    await visible('Done');
    await go('ticket.html?id=TKT-706');
    assert.equal(await get('[name="owner"]').inputValue(), 'Avery Chen');
    await get('textarea').fill('Check the new settings');
    await submit('reply');
    await visible('Check the new settings');
    await select('status', 'Resolved');
    await submit('ticket');
    await go('activity-center.html');
    await visible('Updated ticket');
    assert.ok(!(await get('main').innerText()).includes('Check the new settings'));
    await go('action-inbox.html');
    await action('read');
    await action('snooze');
    await click('main a[href*="filter=later"]');
    await action('snooze');
    await go('orders.html');
    await select('status', 'Ready');
    if (width < 700) await get('main [data-sort]').selectOption('total.asc');
    else await click('main th a[href*="sort=total"]');
    await action('columns');
    await get('#workspace-dialog [name="channel"]').uncheck();
    await submit('columns');
    await action('save-view');
    await get('#workspace-dialog [name="name"]').fill('Ready sorted');
    await submit('save-view');
    await go('orders.html');
    await get('#w-views').selectOption('0');
    assert.equal(await p.locator('main th[data-key]').count(), 5);
    assert.equal(await get('main [name="status"]').inputValue(), 'Ready');
    assert.ok(p.url().includes('sort=total'));
    const view = p.url();
    await click('main tbody a');
    await submit('order');
    await visible('Fulfilled');
    await p.goBack();
    assert.equal(p.url(), view);
    assert.equal(await p.locator('main th[data-key]').count(), 5);
    for (const [file, filter, value] of [
      ['support', 'priority', 'Urgent'],
      ['customers', 'plan', 'Scale'],
    ]) {
      await go(file + '.html');
      await select(filter, value);
      await action('save-view');
      await get('#workspace-dialog [name="name"]').fill('Saved');
      await submit('save-view');
      await go(file + '.html');
      await get('#w-views').selectOption('0');
      assert.ok(p.url().includes(filter + '=' + value));
    }
    await go('crm.html');
    await get('[data-move="deals"]').selectOption('Won');
    await p.reload();
    await get('[data-lane="Won"] [data-record="DL-101"]').waitFor();
    await go('kanban-board.html');
    await get('[data-move="tasks"]').selectOption('Done');
    await get('[data-lane="Done"] [data-record="TSK-401"]').waitFor();
    await action('new-task');
    await get('#workspace-dialog [name="name"]').fill('Review test project');
    await submit('task');
    await go('calendar.html');
    await visible('Review test project');
    await go('subscriptions.html');
    await action('plan');
    await get('#workspace-dialog [name="plan"]').selectOption('Team');
    await submit('plan');
    await go('customer-profile.html?id=CUS-201');
    await visible('Team');
    await go('team.html');
    await action('invite');
    await get('#workspace-dialog [name="email"]').fill('tester@example.org');
    await submit('invite');
    await visible('tester@example.org');
    await go('inventory.html?id=SKU-101');
    await get('main [name="stock"]').fill('720');
    await submit('stock');
    await visible('720');
    await go('reports.html');
    await select('preset', '45');
    await click('main a[href*="report=revenue"]');
    assert.equal(await get('[name="preset"]').inputValue(), '45');
    await click('main a[href*="metric=paid"]');
    await click('main .w-period[href*="period=previous"]');
    assert.ok(p.url().includes('period=previous'));
    await csv();
    await p.goBack();
    assert.ok(p.url().includes('period=current'));
    await csv();
    await click('main a[href*="report=support"]');
    await click('main a[href*="metric=unresolved"]');
    await csv();
    await get('[name="from"]').fill('2004-01-02');
    await get('[name="to"]').fill('2004-01-01');
    await submit('dates');
    assert.match(await get('#workspace-status').textContent(), /start date/);
    await get('[name="to"]').fill('2004-01-03');
    await submit('dates');
    await visible('No matching records.');
    await csv();
    // The range the user is still editing must survive another tab's changes.
    await go('reports.html?report=support&metric=unresolved');
    const count = await p.locator('main tbody tr').count();
    await get('[name="from"]').fill('2025-02-01');
    const second = await context.newPage();
    await second.goto(base + 'ticket.html?id=TKT-701');
    await second.locator('main [name=status]').selectOption('Resolved');
    await second.locator('main button[type=submit]').last().click();
    await p.waitForFunction(
      (expected) => document.querySelectorAll('main tbody tr').length === expected,
      count - 1,
    );
    assert.equal(await get('[name="from"]').inputValue(), '2025-02-01');
    await second.close();
    await go('appearance.html');
    await select('theme', 'Light');
    await submit('appearance');
    await go('components.html');
    await get('html[data-bs-theme="light"]').waitFor();
    assert.equal(await p.locator('[data-action="markup"]').count(), 25);
    await action('markup');
    await get('#workspace-dialog textarea').waitFor();
    await p.keyboard.press('Escape');
    await go('workspace-settings.html');
    await action('reset');
    await submit('reset');
    await visible('Workspace home');
    await go('activity-center.html');
    await visible('Changes to your records will appear here.');
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, 'passed');
  } catch (error) {
    console.error(engine.name(), width, p.url(), errors);
    throw error;
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) for (const w of [1440, 390]) await test(engine, w);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
