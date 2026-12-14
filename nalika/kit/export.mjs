import { project, settings, pages, recipes, theme } from './project.mjs';
import { archive, save } from './archive.mjs';

const readme = `# Nalika starter

Open index.html in a browser. The three pages share the same local files and work without a network or build step. Order edits and store form changes are temporary. Only fictional sample data is included.

## Customize

Edit theme.css to change the accent, corner sizes, width and spacing. The html element selects the navigation (data-layout="sidebar" or "horizontal") and color mode (data-mode="light", "dark" or "system"). To recreate these options in Nalika, import settings.json in Layout builder. Changes made to CSS by hand do not change the JSON.

## Add a component

Open starter.html in an editor. Copy a fragment from recipes/ into its main element. Keep the .kit body class, the three local stylesheets and the deferred kit.js script. Each block uses its own data-kit scope. Use NalikaKit.mount(container) after inserting new blocks at runtime. Sample orders and chart values live in each block's table body.

For a filter bar or table, set data-view="loading", "empty" or "error" on the data-kit element to test each state. Remove the attribute and dispatch a kit:refresh event on that element to show rows again. Date forms emit kit:range events with from, to and days. The chart always has a table alternative.

## Keyboard behavior

` + Object.values(recipes).map(([name,,keys])=>'- '+name+' — '+keys).join('\n')+`

## Dependencies

Bootstrap 6.0.0-alpha.2 CSS, kit.css, theme.css and kit.js. See licenses.txt. The sample uses native dialogs and inline icons. JavaScript controls modify local examples only. Connect authenticated services and validate input on your server before using real records.
`;

export const json = config => JSON.stringify(settings(config),null,2)+'\n';
export async function exportKit(config) {
  const snapshot = settings(config);
  const files = {
    'theme.css':theme(snapshot), 'settings.json':json(snapshot),'README.md':readme,
  };
  for (const name of Object.keys(pages)) files[name+'.html'] = project(name,snapshot);
  files['starter.html'] = project('index', snapshot, false, '<main class="kit-main">\n  <h1>Starter page</h1>\n  <!-- Paste components from recipes/ here. -->\n</main>').replace('Store overview ·','Starter page ·');
  for (const [name,recipe] of Object.entries(recipes)) files['recipes/'+name+'.html']=recipe[3]+'\n';
  const assets = ['../../vendor/bootstrap/6.0.0-alpha.2/css/bootstrap.min.css','kit.css','kit.js','licenses.txt'];
  await Promise.all(assets.map(async path=>{
    const response = await fetch(new URL(path,import.meta.url));
    const text = await response.text();
    if (!response.ok || !text.trim() || /^\s*</.test(text)) throw Error('Could not load '+path.split('/').pop()+'. Check your connection and try again.');
    files[path.split('/').pop()] = text;
  }));
  save(archive(files),'nalika-starter.zip');
}
