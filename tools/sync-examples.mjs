// Keep direct links and screenshots usable without waiting for the gallery script.
import { readFile, writeFile } from 'node:fs/promises';
import { examples, exampleUrl } from '../nalika/js/workspace/examples.mjs';
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const cards = examples
  .map((item) => {
    const { key, title, task, icon } = item;
    return `      <article class="g-card" id="${key}">
        <a class="g-launch" href="nalika/${escape(exampleUrl(item))}">
          <div class="g-mat"><span class="g-shot">
            <img class="dark" src="nalika/img/examples/${key}-dark.png" alt="">
            <img class="light" src="nalika/img/examples/${key}-light.png" alt="">
          </span></div>
          <div class="g-caption">
            <span class="g-icon"><i class="bi bi-${icon}" aria-hidden="true"></i></span>
            <div>
              <h2>${escape(title)} <span class="g-done" hidden><i class="bi bi-check-circle-fill" aria-hidden="true"></i><span class="visually-hidden">Completed</span></span><i class="bi bi-arrow-right g-go" aria-hidden="true"></i></h2>
              <p>${escape(task)}</p>
            </div>
          </div>
        </a>
        <button type="button" class="nk-icon-button g-zoom" aria-label="Enlarge ${escape(title)}" aria-haspopup="dialog" aria-controls="g-viewer"><i class="bi bi-arrows-angle-expand" aria-hidden="true"></i></button>
      </article>`;
  })
  .join('\n');

const preview = 'https://preview.colorlib.com/theme/nalika-bootstrap-6-alpha-2/nalika/';
const github = examples.map(
  (e) =>
    `[![${e.title}](nalika/img/examples/${e.key}-dark.png)](${preview}${exampleUrl(e)})<br>**[${e.title}](${preview}${exampleUrl(e)})** · [Source](nalika/js/workspace/${e.source})<br>${e.task}`,
);
async function sync(file, mark, content) {
  const path = new URL('../' + file, import.meta.url);
  const old = await readFile(path, 'utf8');
  const start = '<!-- ' + mark + ' -->',
    end = '<!-- /' + mark + ' -->';
  if (!old.includes(start) || !old.includes(end)) throw Error('Missing markers in ' + file);
  const next =
    old.slice(0, old.indexOf(start) + start.length) +
    '\n' +
    content +
    '\n' +
    old.slice(old.lastIndexOf('\n', old.indexOf(end)) + 1);
  if (next === old) return;
  if (process.argv.includes('--check')) throw Error('Refresh ' + file + ' with node tools/sync-examples.mjs');
  await writeFile(path, next);
}
await sync('index.html', 'cards', cards);
await sync(
  'README.md',
  'gallery',
  `
| Orders and support | Customers and reports |
| --- | --- |
| ${github[0]} | ${github[1]} |
| ${github[2]} | ${github[3]} |
`,
);
