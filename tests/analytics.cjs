// Separate from CDN resilience. Inspect every attempted request, including blocked telemetry.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const base = new URL(process.env.BASE || 'http://127.0.0.1:54110/nalika/');
const marker = 'nalikaformprobe742';
const metrics =
  /(^|\.)(analytics\.google\.com|google-analytics\.com|googletagmanager\.com|doubleclick\.net|cloudflareinsights\.com)$/i;
function includesInput(raw) {
  let content = raw.toLowerCase();
  for (let i = 0; i < 3; i++) {
    if (content.includes(marker)) return true;
    content = content
      .replace(/%([a-f0-9]{2})/g, (_, n) => String.fromCharCode(parseInt(n, 16)))
      .toLowerCase();
  }
  return content.includes(marker);
}
async function test(engine) {
  const b = await engine.launch();
  try {
    const p = await b.newPage({ serviceWorkers: 'block' });
    const leaks = [],
      errors = [];
    let total = 0,
      analytics = 0;
    p.on('pageerror', (err) => errors.push(err.message));
    p.setDefaultTimeout(7500);
    await p.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      const tracking = metrics.test(url.hostname);
      if (tracking) analytics++;
      total++;
      if (
        includesInput([req.url(), req.postData() || '', JSON.stringify(await req.allHeaders())].join(' '))
      ) {
        leaks.push([url.hostname, req.method(), req.resourceType()]);
        return route.abort();
      }
      if (tracking || url.origin !== base.origin || req.method() !== 'GET') return route.abort();
      return route.continue();
    });
    const go = (slug) => p.goto(new URL(slug + '.html', base).href);
    await go('login');
    await p.fill('#username', marker + '@example.test');
    await p.fill('#password', 'demo-' + marker);
    await p.click('form[data-demo-form] [type=submit]');
    await p.waitForFunction(() => document.querySelector('#username').value === '');
    await go('mailbox-compose');
    await p.fill('#mail-to', marker + '@example.test');
    await p.fill('#mail-subject', 'Subject ' + marker);
    await p
      .locator('#nk-message-editor .ql-editor, #nk-message-editor[contenteditable=true]')
      .first()
      .fill('Message ' + marker);
    await p.click('#compose-form [type=submit]');
    await p
      .getByText('Message ' + marker, { exact: true })
      .last()
      .waitFor();
    assert.match(await p.innerText('#message-preview'), new RegExp(marker));
    await go('blog-details');
    await p.fill('#comment-name', marker);
    await p.fill('#comment-body', 'Comment ' + marker);
    await p.click('#comment-form button');
    await p
      .getByText('Comment ' + marker, { exact: true })
      .first()
      .waitFor();
    await go('file-manager');
    await p.setInputFiles('#local-files', {
      name: marker + '.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('File ' + marker),
    });
    await p.fill('#example-search', marker);
    await p.locator('#file-list li').first().waitFor();
    await go('workspace-home');
    await p.waitForTimeout(350);
    assert.ok(total > 10);
    assert.deepEqual(errors, []);
    assert.deepEqual(leaks, [], 'Demo input entered a request');
    if (process.env.EDITION) assert.equal(analytics, 0, 'Unexpected analytics in a download');
    console.log(
      engine.name(),
      total,
      'requests inspected,',
      analytics,
      'analytics attempts, no input markers',
    );
  } finally {
    await b.close();
  }
}
(async () => {
  assert.ok(includesInput('%6Ealikaformprobe742'));
  assert.ok(!includesInput('nalika/index.html'));
  for (const engine of [chromium, webkit]) await test(engine);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
