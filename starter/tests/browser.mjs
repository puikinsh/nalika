import { workflows } from './operations.mjs';
import { chromium, webkit } from 'playwright';
import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { start } from '../server.mjs';

async function run(engine) {
  const directory = mkdtempSync(join(tmpdir(), 'nalika-flow-'));
  const { server, origin, setup } = await start({ directory, port: 0, sample: true });
  const b = await engine.launch();
  try {
    const issues = [];
    const pass = randomBytes(24).toString('hex');
    const account = 'admin@example.test';
    async function createPage(width) {
      const p = await b.newPage({ viewport: { width, height: 860 }, reducedMotion: 'reduce' });
      p.setDefaultTimeout(7500);
      p.on('pageerror', (err) => issues.push(err.message));
      p.on('console', (m) => {
        if (/content security policy|content-security-policy/i.test(m.text())) issues.push(m.text());
      });
      await p.route('**/*', (r) => {
        if (new URL(r.request().url()).origin === origin) return r.continue();
        issues.push('Unexpected request outside the app');
        return r.abort();
      });
      return p;
    }
    async function check(p, selector = 'main') {
      await p.locator(selector).first().waitFor();
      await p.evaluate(() => document.fonts.ready);
      const bad = await p.evaluate(() => {
        const broken = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) broken.push('document');
        for (const el of document.querySelectorAll(
          'dialog[open],button,select,.status,.stat span,.item,.pager,.heading,.tools,nav,table,.order-summary,.identity,.label',
        )) {
          if (!el.getBoundingClientRect().width) continue;
          if (el.scrollWidth > el.clientWidth + 2)
            broken.push((el.className || el.tagName) + ' ' + el.innerText.slice(0, 30));
        }
        for (const i of document.querySelectorAll('.bi')) {
          if (!i.getBoundingClientRect().width) continue;
          if (['none', 'normal', '""'].includes(getComputedStyle(i, '::before').content))
            broken.push(i.className);
        }
        return broken;
      });
      assert.deepEqual(bad, [], engine.name() + ' width ' + p.viewportSize().width + ' ' + bad.join(' '));
    }
    const submit = async (p) => p.locator('form button[type=submit]:visible').click();
    async function signIn(p, email = account, secret = pass) {
      await p.goto(origin);
      await p.fill('[name=email]', email);
      await p.fill('[name=password]', secret);
      await submit(p);
      await p.waitForSelector('tr[data-row]');
    }
    const page = await createPage(390);
    await page.goto(origin + '/#join/' + setup);
    await check(page, '[name=name]');
    assert.equal(new URL(page.url()).hash, '');
    await page.fill('input[name=name]', 'Avery Chen');
    await page.fill('input[name=email]', account);
    await page.fill('input[name=password]', pass);
    await submit(page);
    await page.waitForSelector('tr[data-row]');
    async function width(n) {
      await page.setViewportSize({ width: n, height: 860 });
      await check(page, 'tr[data-row]');
    }
    for (const w of [320, 375, 390, 480, 481, 540, 699, 700, 768, 870, 871, 1024, 1139, 1140, 1280, 1440]) {
      await width(w);
      const count = await page.locator('nav:visible').count();
      assert.equal(count, 1);
      await page.click('[data-action=theme]:visible');
      await check(page);
      assert.equal(await page.locator('[data-action=logout]:visible').count(), 1);
      if ([320, 700, 1024, 1440].includes(w)) {
        await page.locator('tr button').first().focus();
        await page.keyboard.press('Enter');
        await check(page, 'dialog[open] [name=status]');
        await page.keyboard.press('Escape');
        await page.waitForSelector('dialog[open]', { state: 'hidden' });
      }
    }
    console.log(engine.name(), '16 widths in both themes, order dialogs and keyboard passed');
    await page.click('[data-action=next]');
    await page.waitForSelector('tr[data-row="4191"]');
    await page.locator('[data-action=filter][data-id=Ready]').click();
    await page.waitForSelector('tr[data-row="4201"]');
    await page.fill('[name=q]', 'no matching order');
    await page.click('[data-action=clear]');
    await page.waitForSelector('tr[data-row="4201"]');
    await page.click('[data-action=create]');
    const customer = 'Harbor & Moss <store>';
    await page.fill('[name=customer]', customer);
    await page.fill('[name=product]', 'Desk lamp');
    await page.fill('[name=amount]', '123.45');
    await submit(page);
    await page.waitForSelector('tr[data-row="4202"]');
    assert((await page.locator('tr[data-row="4202"]').innerText()).includes(customer));
    await page.reload();
    await page.click('tr[data-row="4202"] button');
    await page.waitForSelector('dialog[open] [name=status]');
    assert.equal(await page.inputValue('[name=status]'), 'Ready');
    await submit(page);
    await page.waitForSelector('tr[data-row="4202"] .Ready');
    await page.click('a[href="#history"]');
    await page.getByText('Processing → Ready').waitFor();
    await page.click('a[href="#team"]');
    await page.click('[data-action=invite]');
    const guestEmail = 'guest@example.test';
    await page.fill('[name=email]', guestEmail);
    await submit(page);
    const link = await page.inputValue('[name=link]');
    await page.keyboard.press('Escape');
    const guest = await createPage(320);
    await guest.goto(link);
    await guest.fill('[name=name]', 'Jamie Smith');
    await guest.fill('[name=password]', pass);
    await submit(guest);
    await check(guest, 'tr[data-row]');
    assert.equal(await guest.locator('[data-action=create],a[href="#team"],a[href="#history"]').count(), 0);
    await guest.click('tr[data-row="4202"] button');
    await check(guest, 'dialog[open]');
    assert.equal(await guest.locator('dialog form').count(), 0);
    await guest.keyboard.press('Escape');
    await page.setViewportSize({ width: 320, height: 820 });
    await page.click('[data-action=refresh]');
    await check(page, '[data-action=member]');
    await page.click('[data-action=member]');
    await page.selectOption('[name=role]', 'Member');
    await submit(page);
    await page.locator('.label').filter({ hasText: 'Member' }).waitFor();
    await guest.click('[data-action=refresh]');
    await guest.waitForSelector('form[data-form=login]');
    await signIn(guest, guestEmail);
    await guest.click('tr[data-row="4202"] button');
    await submit(guest);
    await guest.waitForSelector('tr[data-row="4202"] .Fulfilled');
    await guest.click('a[href="#account"]');
    await check(guest, '[data-action=password]');
    const copy = await createPage(768);
    await signIn(copy);
    await page.click('a[href="#account"]');
    await check(page, '[data-action=revoke]');
    await page.click('[data-action=revoke]');
    await page.waitForSelector('[data-action=revoke]', { state: 'hidden' });
    await copy.reload();
    await copy.waitForSelector('form[data-form=login]');
    assert.equal(await copy.locator('[data-credential]').count(), 0);
    assert.equal(await copy.inputValue('[name=email]'), '');
    assert.equal(await copy.inputValue('[name=password]'), '');
    await page.click('[data-action=password]');
    await page.fill('[name=current]', pass);
    const next = randomBytes(24).toString('hex');
    await page.fill('[name=password]', next);
    await submit(page);
    await page.waitForSelector('dialog[open]', { state: 'hidden' });
    await page.click('[data-action=logout]:visible');
    await page.waitForSelector('form[data-form=login]');
    await check(page);
    await signIn(page, account, next);
    await page.waitForSelector('tr[data-row="4202"] .Fulfilled');
    await workflows(page, engine, check);
    assert.deepEqual(issues, []);
    console.log(
      engine.name(),
      'admin, invitation, viewer, member, orders, history, session revocation and password change passed',
    );
  } finally {
    await b.close();
    const stopped = once(server, 'close');
    server.close();
    await stopped;
    rmSync(directory, { recursive: true, force: true });
  }
}
for (const engine of [chromium, webkit]) await run(engine);
