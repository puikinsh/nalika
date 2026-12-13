// Export the same accessible sample that appears in the viewer, without the dashboard shell.
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const root = path.join(__dirname, '..', 'nalika');
  const html = await fs.readFile(path.join(root, 'pdf-viewer.html'), 'utf8');
  const report = html.match(/<article class="nk-document"[\s\S]*?<\/article>/)?.[0];
  if (!report) throw new Error('Missing document preview');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html lang="en"><title>Store performance | Nalika</title><body>' + report + '</body></html>');
    await page.addStyleTag({ path: path.join(root, 'report.css') });
    await page.pdf({ path: path.join(root, 'pdf/store-performance.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true });
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
