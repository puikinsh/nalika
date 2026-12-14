// Start the supplied loopback server with npm run preview:tables.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';

async function exercise(engine, width, root, http) {
  const b = await engine.launch();
  const context = await b.newContext({ viewport: { width, height: 840 }, reducedMotion: 'reduce' });
  const p = await context.newPage();
  await require('./offline.cjs')(p.context());
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const el = (s) => p.locator(s);
  const modal = el('#workspace-dialog');
  const go = async (file) => {
    await p.goto(root + file);
    await el('main h1').first().waitFor();
  };
  const team = (tab) => go('team.html?tab=' + tab);
  const tab = (name) => el('.tm-tabs a[href$="=' + name + '"]').click();
  const act = (name) =>
    el('[data-action="' + name + '"]:visible')
      .first()
      .click();
  const open = (key) => el('main [data-id="' + key + '"]').click();
  const submit = (name) => modal.locator('[data-form="' + name + '"] button[type=submit]').click();
  const as = (role) => el('[data-preview-role]').selectOption(role);
  const check = async (status) => {
    const request = http ? p.waitForResponse((r) => r.url().endsWith('/__nalika/invitations/check')) : null;
    await act('team-check');
    if (request) assert.equal((await request).status(), status);
    await el('#tm-result .w-tag').waitFor();
    assert.match(await el('#tm-result').innerText(), status === 403 ? /Denied/ : /Allowed/);
    if (!http) assert.match(await el('#tm-result').innerText(), /Browser simulation/);
  };
  try {
    await team('members');
    await el('[data-team-search]').fill('No such member');
    await act('team-clear');
    await el('[data-team-role]').selectOption('Support');
    assert.equal(await el('main .tm-row[data-id]').count(), 1);
    await open('USR-2');
    await p.keyboard.press('Escape');
    await modal.waitFor({ state: 'hidden' });
    await open('USR-2');
    await modal.locator('[data-member-role]').selectOption('Billing');
    await submit('team-role');
    assert.equal(await el('main [data-id=USR-2] .tm-role').innerText(), 'Billing');
    await open('USR-2');
    await act('team-suspend');
    await submit('team-suspend');
    assert.equal(await el('main [data-id=USR-2] .tm-state').innerText(), 'Suspended');
    await go('ticket.html?id=TKT-706');
    assert.doesNotMatch(await el('[data-form=ticket] [name=owner]').textContent(), /Morgan Blake/);
    await team('members');
    await open('USR-2');
    await act('team-restore');
    await submit('team-restore');
    await open('ME');
    assert.equal(await modal.locator('[data-member-role]').count(), 0);
    await p.keyboard.press('Escape');
    console.log(engine.name(), width, 'directory, drawer and suspension passed');

    await act('invite');
    await modal.locator('[name=email]').fill('New.person@example.org');
    await modal.locator('[name=role]').selectOption('Support');
    await submit('invite');
    const invitation = el('main [data-action=team-invitation]').filter({ hasText: 'new.person@example.org' });
    await invitation.waitFor();
    const id = await invitation.getAttribute('data-id');
    await act('invite');
    await modal.locator('[name=email]').fill('new.person@example.org');
    await submit('invite');
    assert.match(await modal.locator('[role=alert]').textContent(), /already exists/);
    await p.keyboard.press('Escape');
    await invitation.click();
    await act('team-revoke');
    await submit('team-revoke');
    assert.match(await invitation.innerText(), /Revoked/);
    await invitation.click();
    await modal.getByRole('link', { name: 'View history' }).click();
    await el('main .tm-timeline').waitFor();
    assert.deepEqual(await el('.tm-timeline strong').allTextContents(), [
      'Revoked invitation',
      'Created Support invitation',
    ]);
    await tab('invitations');
    await open('INV-102');
    assert.equal(await modal.locator('[data-action=team-accept]').count(), 0);
    await act('team-renew');
    await submit('team-renew');
    await invitation.click();
    await act('team-renew');
    await submit('team-renew');
    await invitation.click();
    await act('team-accept');
    await modal.locator('[name=name]').fill('Ren Taylor');
    await submit('team-accept');
    await el('main [data-action=team-member]').filter({ hasText: 'Ren Taylor' }).waitFor();
    await go('support.html');
    await el('[data-row=TKT-706]').check();
    await el('[data-grid=review]').click();
    await modal.locator('[data-target]').selectOption('Ren Taylor');
    await modal.locator('[data-grid=apply]').click();
    await modal.getByRole('button', { name: 'Done' }).click();
    assert.equal(await el('td[data-key=owner]').first().textContent(), 'Ren Taylor');
    console.log(engine.name(), width, 'invite lifecycle, history and assignment passed');

    await team('roles');
    await check(200);
    await as('Support');
    await check(403);
    await go('customer-profile.html?id=CUS-207');
    const has = async (name) => (await el('main [data-action=' + name + ']:visible').count()) > 0;
    assert.ok((await has('assign')) && !(await has('plan')));
    await team('roles');
    await as('Billing');
    await go('customer-profile.html?id=CUS-207');
    assert.ok(!(await has('assign')) && (await has('plan')));
    await team('roles');
    await as('Viewer');
    await check(403);
    await tab('members');
    assert.ok(!(await has('invite')));
    await go('ticket.html?id=TKT-706');
    assert.ok(await el('[data-form=reply] textarea').isDisabled());
    await go('orders.html?source=demo');
    await el('[data-row]').first().check();
    assert.equal(await el('[data-grid=review]').count(), 0);
    assert.ok(await el('[data-grid=export-picked]').isVisible());
    await team('roles');
    await act('exit-preview');
    await act('team-edit');
    await modal.locator('[name=billing]').check();
    await submit('team-rules');
    await as('Support');
    await go('customer-profile.html?id=CUS-207');
    assert.ok((await has('assign')) && (await has('plan')));
    await act('exit-preview');
    console.log(
      engine.name(),
      width,
      http ? 'HTTP' : 'browser',
      'matrix, read-only and denied checks passed',
    );

    await team('sessions');
    await open('phone');
    await submit('team-end');
    assert.equal(await el('[data-id=phone]').count(), 0);
    await open('others');
    await submit('team-end');
    await p.reload();
    await el('.tm-device').first().waitFor();
    assert.equal(await el('.tm-device .w-tag').filter({ hasText: 'Signed out' }).count(), 3);
    assert.equal(await el('.tm-device .w-tag').filter({ hasText: 'Current' }).count(), 1);
    await tab('history');
    await el('[data-team-filter]').selectOption('Sessions');
    assert.equal(await el('main .tm-timeline li').count(), 2);
    await el('[data-team-filter]').selectOption('Permissions');
    assert.match(await el('main .tm-timeline').innerText(), /Granted permission to manage plans/);
    await team('members');
    await open(id);
    await modal.locator('[data-member-role]').selectOption('Member');
    const second = await context.newPage();
    await second.goto(root + 'team.html');
    await second.locator('main [data-id="' + id + '"]').click();
    await second.locator('[data-action=team-suspend]').click();
    await second.locator('[data-form=team-suspend] button[type=submit]').click();
    await second.close();
    await submit('team-role');
    assert.match(await modal.locator('[role=alert]').innerText(), /record changed/);
    await p.keyboard.press('Escape');
    await p.reload();
    assert.equal(await el('main [data-id="' + id + '"] .tm-state').innerText(), 'Suspended');
    await go('workspace-settings.html');
    await act('reset');
    await submit('reset');
    await p.waitForURL(/workspace-home/);
    await team('members');
    assert.equal(await el('main [data-id="' + id + '"]').count(), 0);
    assert.deepEqual(errors, []);
    console.log(engine.name(), width, 'sessions, cross-tab conflict, workspace reset passed');
  } catch (e) {
    console.error(engine.name(), width, p.url(), errors);
    throw e;
  } finally {
    await b.close();
  }
}
(async () => {
  for (const [browser, width] of [
    [chromium, 1440],
    [webkit, 390],
  ])
    await exercise(browser, width, base, true);
  if (process.env.STATIC_BASE) await exercise(chromium, 320, process.env.STATIC_BASE, false);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
