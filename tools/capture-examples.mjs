// Capture the real example panels, with a clean tab for each theme. No mock content or injected styles.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { examples, exampleUrl } from '../nalika/js/workspace/examples.mjs';

const root = new URL(process.env.BASE || 'http://127.0.0.1:54110/nalika/');
if (!['127.0.0.1', 'localhost', '[::1]'].includes(root.hostname)) throw Error('Use a loopback preview.');
const folder = new URL('../nalika/img/examples/', import.meta.url);
await mkdir(folder, { recursive: true });
const regions = {
  fulfillment: [1220, '.w-head', '.w-panel:last-child'],
  'follow-up': [1366, '.w-head', '.w-grid.w-four + .w-panel'],
  triage: [1184, '.ex-triage', '.ex-triage'],
  retention: [1366, '.w-filter', '.w-grid.w-four + .w-panel'],
};
const portrait = {
  fulfillment: [430, '.w-grid', '.w-panel:last-child'],
  'follow-up': [430, '.w-grid.w-four + .w-panel', '.w-grid.w-four + .w-panel'],
  triage: [430, '.ex-triage > :last-child', '.ex-triage > :last-child'],
  retention: [430, '.w-grid.w-four + .w-panel', '.w-grid.w-four + .w-panel'],
};
const browser = await chromium.launch();
try {
  for (const layout of [regions, portrait])
    for (const item of examples) {
      const [width, start, end] = layout[item.key];
      for (const theme of ['dark', 'light']) {
        const p = await browser.newPage({
          viewport: { width, height: 1750 },
          deviceScaleFactor: layout === portrait ? 2 : 1.5,
          locale: 'en-US',
          reducedMotion: 'reduce',
        });
        await p.route('**/*', (route) =>
          new URL(route.request().url()).origin === root.origin ? route.continue() : route.abort(),
        );
        await p.goto(new URL(exampleUrl(item) + '&theme=' + theme, root).href);
        await p
          .locator(`html[data-bs-theme="${theme}"] .ex-guide[data-complete="false"]`)
          .waitFor({ timeout: 6000 });
        await p.evaluate(() => document.fonts.ready);
        const box = await p
          .locator('main > ' + start)
          .first()
          .boundingBox();
        const last = await p
          .locator('main > ' + end)
          .first()
          .boundingBox();
        const pad = layout === portrait ? 13 : 16;
        const clip = {
          x: Math.floor(box.x - pad),
          y: Math.floor(box.y - pad),
          width: Math.ceil(box.width + 2 * pad),
          height: Math.ceil(last.y + last.height - box.y + 2 * pad),
        };
        if (clip.height > 680 || clip.width < width * 0.7) throw Error('Unexpected region for ' + item.key);
        const path = fileURLToPath(
          new URL(item.key + (layout === portrait ? '-phone-' : '-') + theme + '.png', folder),
        );
        await p.screenshot({ path, clip, animations: 'disabled' });
        console.log(item.key, theme, clip.width, clip.height);
        await p.close();
      }
    }
} finally {
  await browser.close();
}
