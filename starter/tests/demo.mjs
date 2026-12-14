import assert from 'node:assert/strict';
import { once } from 'node:events';
import { join } from 'node:path';
import { chromium, webkit } from 'playwright';
import { start } from '../server.mjs';

async function close(server) {
  const stopped = once(server, 'close');
  server.close();
  await stopped;
}

async function testDemo(engine) {
  let instance = await start({ port: 0, demo: true });
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (m) => {
      if (/insecure|not secure|content security policy|mixed content/i.test(m.text()))
        errors.push(m.text());
    });
    await page.addInitScript(() => {
      // Exercise the Clipboard API and its denied path without changing the developer's clipboard.
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          async writeText(value) {
            if (window.blockCopy) throw new DOMException('Denied', 'NotAllowedError');
            window.copied = value;
          },
        },
      });
    });
    const checkValues = async () => {
      await page.waitForSelector('.demo-details');
      assert(
        await page.evaluate(() =>
          ['email', 'password'].every((key) => {
            const field = document.querySelector('[name="' + key + '"]');
            const displayed = document.querySelector('[data-credential="' + key + '"]');
            return field.value && field.value === displayed.textContent && !displayed.hidden;
          }),
        ),
      );
    };
    await page.goto(instance.origin);
    await checkValues();
    assert(await page.evaluate(() => window.isSecureContext));
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [768, 1024],
      [1366, 768],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      for (let mode = 0; mode < 2; mode++) {
        const issues = await page.evaluate(() => {
          const issues = [];
          if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
          const boxes = [
            ...document.querySelectorAll(
              '.demo-value code,.demo-value button,.brand,.mode,form input,.primary,.panel',
            ),
          ];
          for (const node of boxes) {
            if (node.scrollWidth > node.clientWidth + 1) issues.push('control overflow ' + node.className);
            if (
              node.matches('code') &&
              node.clientHeight > parseFloat(getComputedStyle(node).lineHeight) + 1
            )
              issues.push('wrapped credential');
          }
          for (const icon of document.querySelectorAll('.bi')) {
            if (['none', 'normal', '""'].includes(getComputedStyle(icon, '::before').content))
              issues.push('missing icon');
          }
          return issues;
        });
        assert.deepEqual(issues, [], engine.name() + ' at ' + width + ' ' + issues.join(','));
        if (process.env.NALIKA_SHOTS && engine === chromium && [320, 390, 1366].includes(width)) {
          await page.mouse.move(2, 2);
          const theme = await page.locator('html').getAttribute('data-bs-theme');
          await page.screenshot({
            fullPage: true,
            path: join(process.env.NALIKA_SHOTS, 'demo-' + width + '-' + theme + '.png'),
          });
        }
        await page.locator('[data-action=theme]').click();
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    for (const key of ['email', 'password']) {
      const copy = page.getByRole('button', { name: 'Copy demo ' + key });
      await copy.click();
      assert(
        await page.evaluate(
          (k) => window.copied === document.querySelector('[name="' + k + '"]').value,
          key,
        ),
      );
      await page.evaluate(() => {
        window.blockCopy = true;
      });
      await copy.click();
      await page.waitForFunction(
        (k) => window.getSelection().toString() === document.querySelector('[name="' + k + '"]').value,
        key,
      );
      await page.evaluate(() => {
        window.blockCopy = false;
      });
    }
    await page.fill('[name=email]', 'test@example.test');
    await page.fill('[name=password]', 'changed');
    await page.getByRole('button', { name: 'Restore' }).click();
    await checkValues();
    const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
    await signIn.click();
    await page.waitForSelector('[data-row="4201"]');
    await page.click('[href="#account"]');
    await page.waitForSelector('.panel .label');
    assert.equal(await page.locator('[data-action=password]').count(), 0);
    await page.click('[data-action=logout]:visible');
    await checkValues();
    const port = instance.server.address().port;
    await close(instance.server);
    instance = await start({ port, demo: true });
    await signIn.click();
    await page.getByText('The demo restarted.', { exact: false }).waitFor();
    await checkValues();
    await signIn.click();
    await page.waitForSelector('[data-row="4201"]');
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      'demo in both themes at six sizes, copy and selection, restore, sign-in, sign-out and rotation passed',
    );
  } finally {
    await browser.close();
    if (instance.server.listening) await close(instance.server);
  }
}
for (const engine of [chromium, webkit]) await testDemo(engine);
