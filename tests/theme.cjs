// Start the bundled server with npm run preview. Browser contexts never share user data.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
const source = path.join(__dirname, '..', 'nalika');
const routes = fs.readdirSync(source).filter(name => name.endsWith('.html'));

for (const name of routes) {
  const html = fs.readFileSync(path.join(source, name), 'utf8');
  assert.equal(html.match(/src="js\/theme.js"/g)?.length, 1, name);
  assert.ok(html.indexOf('src="js/theme.js"') < html.indexOf('rel="stylesheet"'), name);
  assert.ok(html.includes('href="theme.css"'), name);
}

async function verify(engine) {
  const browser = await engine.launch();
  const context = await browser.newContext({ colorScheme: 'light', reducedMotion: 'reduce' });
  // Classic dashboard widgets use optional CDN assets. Shell controls must also work offline.
  await context.route('**/*', route =>
    route.request().url().startsWith(new URL('../', base).href) ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(6000);
  const theme = (name, p = page) => p.locator('html[data-bs-theme="' + name + '"]').waitFor();
  const choose = async name => {
    await page.locator('.nk-theme-trigger').click();
    await page.locator('[data-theme-option="' + name + '"]').click();
    await page.locator('#nk-theme-menu').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('[data-theme-option][aria-pressed=true]').textContent().then(s=>s.trim()),name);
  };
  try {
    await page.goto(base);
    await theme('dark');
    await choose('Light');
    await theme('light');
    for (const w of [320, 375, 390, 576, 768, 991, 992, 1366]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.locator('.nk-theme-trigger').click();
      const bounds = await page.locator('#nk-theme-menu').boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= w + 1, 'theme menu at ' + w);
      await page.keyboard.press('Escape');
      await page.locator('#nk-theme-menu').waitFor({state:'hidden'});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), 'viewport '+w);
    }
    await page.goto(base+'customer-profile.html?id=CUS-207');
    await theme('light');
    await page.locator('[data-action="follow"]').first().click();
    const draft = page.locator('#workspace-dialog input[name=name]');
    await draft.fill('Keep this draft');
    const second = await context.newPage();
    await second.goto(base+'reports.html?theme=dark&report=revenue&metric=paid');
    await theme('dark');
    assert.equal(await draft.inputValue(),'Keep this draft');
    assert.equal(new URL(second.url()).search,'?report=revenue&metric=paid');
    await second.close();
    await page.keyboard.press('Escape');
    await page.goto(base+'appearance.html');
    const sample = page.locator('.w-sample');
    await page.locator('select[name=theme]').selectOption('Light');
    assert.equal(await sample.getAttribute('data-bs-theme'), 'light');
    await theme('dark');
    await page.locator('select[name=sidebar]').selectOption('Collapsed');
    assert.ok(await sample.locator('.w-sample-rail').isHidden());
    await page.locator('select[name=sidebar]').selectOption('Expanded');
    const before = await sample.boundingBox();
    await page.locator('select[name=density]').selectOption('Compact');
    assert.ok((await sample.boundingBox()).height < before.height);
    await page.locator('select[name=theme]').selectOption('System');
    await page.locator('[data-form=appearance] button[type=submit]').click();
    await theme('light');
    await page.emulateMedia({ colorScheme:'dark' });
    await theme('dark');
    await choose('Light');
    assert.equal(await page.locator('select[name=theme]').inputValue(),'Light');
    await page.reload();
    await theme('light');
    assert.equal(await page.locator('select[name=density]').inputValue(),'Compact');
    await page.goto(base+'login.html');
    await theme('light');
    await page.locator('#loginForm input').first().fill('alex@example.org');
    await choose('Dark');
    await theme('dark');
    assert.equal(await page.locator('#loginForm input').first().inputValue(),'alex@example.org');
    await page.goto(base+'404.html?theme=light');
    await theme('light');
    await page.goto(base+'../');
    await theme('light');
    await choose('System');
    await theme('dark');
    await page.goto(base+'workspace-settings.html');
    await page.locator('[data-action=reset]').click();
    await page.locator('[data-form=reset] button[type=submit]').click();
    await page.waitForURL('**/workspace-home.html');
    await theme('dark');
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'theme controls, responsive menus, persistence, system mode, reset and drafts passed');
  } finally { await browser.close(); }
}
(async()=>{for(const engine of [chromium,webkit]) await verify(engine)})().catch(err=>{
  console.error(err);
  process.exitCode=1;
});
