const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';

async function run(engine) {
  const browser = await engine.launch();
  try {
    const p = await browser.newPage({ reducedMotion: 'reduce' });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    const visit = name => p.goto(base + name + '.html', { waitUntil: 'domcontentloaded', timeout: 35000 });
    const text = value => p.getByText(value, { exact: true });
    const filter = name => p.click('[data-filter="' + name + '"]');
    const results = p.locator('#mail-list li');

    await visit('file-manager');
    const files = p.locator('#file-list li');
    assert.equal(await files.count(), 8);
    await filter('Starred');
    assert.equal(await files.count(), 2);
    const [download] = await Promise.all([p.waitForEvent('download'), files.first().locator('a').click()]);
    assert.equal((await fs.readFile(await download.path())).subarray(0, 4).toString(), '%PDF');
    const requests = [];
    p.on('request', r => { if (!r.url().startsWith('blob:')) requests.push(r.url()); });
    await p.setInputFiles('#local-files', { name: 'Example.txt', mimeType: 'text/plain', buffer: Buffer.from('local sample') });
    await p.fill('#example-search', 'example.txt');
    assert.equal(await files.count(), 1);
    await files.first().locator('button').last().click();
    assert.equal(await files.count(), 0);
    await filter('Trash');
    await files.first().locator('button').click();
    await filter('All files');
    assert.equal(await files.count(), 1);
    assert.deepEqual(requests, []);

    await visit('mailbox');
    await filter('Unread');
    assert.equal(await results.count(), 3);
    await p.fill('#example-search', 'Stock check');
    assert.equal(await results.count(), 1);
    await results.first().locator('.ex-icon').first().click();
    await results.first().locator('a').click();
    await p.waitForURL('**/mailbox-view.html?id=1');
    assert.equal(await p.textContent('h1'), 'Stock check before dispatch');
    await text('Reply').click();
    await p.waitForURL('**/mailbox-compose.html?reply=1');
    await p.waitForSelector('#compose-form button[type=submit]:enabled');
    assert.equal(await p.inputValue('#mail-to'), 'samira.bond@example.com');
    assert.equal(await p.inputValue('#mail-subject'), 'Re: Stock check before dispatch');
    await p.waitForSelector('.ql-editor');
    await p.fill('.ql-editor', 'Sample reply');
    requests.length = 0;
    await p.click('#compose-form button[type=submit]');
    assert.match(await p.innerText('#message-preview'), /Sample reply/);
    await p.click('#discard-message');
    assert.equal((await p.innerText('.ql-editor')).trim(), '');
    assert.deepEqual(requests, []);
    await visit('mailbox');
    await filter('Starred');
    assert.equal(await results.count(), 2);
    await results.first().locator('.ex-icon').last().click();
    await filter('Trash');
    assert.equal(await results.count(), 1);
    await results.first().locator('.ex-icon').click();
    await filter('Inbox');
    assert.equal(await results.count(), 8);

    await visit('blog');
    const titles = await p.locator('.ex-story h2').allTextContents();
    assert.equal(new Set(titles).size, 8);
    await p.fill('#example-search', 'weekly planning');
    assert.equal(await p.locator('.ex-story').count(), 1);
    await p.click('.ex-story a');
    await p.waitForURL('**/blog-details.html?post=5');
    assert.equal(await p.textContent('h1'), titles[4]);
    await p.fill('#comment-name', 'Reader');
    await p.fill('#comment-body', 'Testing a <b>comment</b>');
    requests.length = 0;
    await p.click('#comment-form button');
    await text('Testing a <b>comment</b>').waitFor();
    assert.deepEqual(requests, []);

    for (const slug of ['blog','blog-details','file-manager','mailbox','mailbox-view','mailbox-compose']) {
      await visit(slug);
      for (const width of [320, 390, 576, 768, 991, 992, 1024, 1366, 1920]) {
        await p.setViewportSize({ width, height: 900 });
        const defects = await p.evaluate(() => {
          const problems = [];
          if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page overflow');
          if (document.querySelectorAll('h1').length !== 1) problems.push('heading');
          if (document.querySelector('main a[href="#"]')) problems.push('dead action');
          const boxes = document.querySelectorAll('main :is(.dash-panel,.ex-tools,.ex-filters,li,.ex-byline)');
          for (const x of boxes) if (x.scrollWidth > x.clientWidth + 2) problems.push([x.className,x.scrollWidth,x.clientWidth]);
          return problems;
        });
        assert.deepEqual(defects, [], slug + ' ' + width + ' ' + JSON.stringify(defects));
      }
    }
    await p.route('https://**/*', route => route.abort());
    await visit('mailbox-compose');
    await p.fill('#mail-to', 'team@example.com');
    await p.fill('#mail-subject', 'Test');
    await p.fill('#nk-message-editor', 'Plain text');
    await p.click('#compose-form button[type=submit]');
    assert.match(await p.textContent('#message-preview'), /Plain text/);
    await visit('index');
    await p.selectOption('#nk-chart-period', 'quarter');
    assert.equal(await p.locator('#curved-line-chart tbody tr').count(), 4);
    await p.selectOption('#sales-measure', 'orders');
    assert.equal(await p.locator('#curved-line-chart th').nth(1).textContent(), 'Orders');
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'mail, files, articles, 54 layouts and blocked-CDN fallbacks passed');
  } finally { await browser.close(); }
}

(async () => { for (const engine of [chromium, webkit]) await run(engine); })().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
