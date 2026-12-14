import {
  heading,
  panel,
  grid,
  stats,
  tag,
  progress,
  go,
  button,
  field,
  select,
  tools,
  empty,
  icon,
  esc,
  show,
  form,
} from './ui.mjs?v=4.0.0-alpha.21';
import { table } from './tables.mjs?v=4.0.0-alpha.21';
import { data } from './ui.mjs?v=4.0.0-alpha.21';

function examples() {
  return [
    [
      'Page header',
      heading('Orders', 'Track shipments.', go('orders.html', 'All orders', 'arrow-right')).replaceAll(
        'h1>',
        'h3>',
      ),
    ],
    ['Primary action', go('reports.html', 'Open reports', 'bar-chart', true)],
    ['Button group', tools(go('saas.html', 'Revenue', 'wallet2'), go('support.html', 'Support', 'headset'))],
    ['Status badges', tools(...['Paid', 'Urgent', 'Waiting', 'Open'].map(tag))],
    ['Usage meter', progress('Monthly quota', 68, '68 of 100 seats')],
    ['Metric', stats([['Subscribers', 120, 'people', 'View accounts', 'customers.html']])],
    ['Empty state', empty('Nothing in your queue.')],
    ['Inline note', '<p class="w-note" role="note">A trial expires in seven days.</p>'],
    [
      'Disclosure',
      '<details><summary>Invoice terms</summary><p>Payment is due within 14 days.</p></details>',
    ],
    ['Date picker', field('Due date', 'due', '', 'date')],
    ['Search field', field('Search', 'query', '', 'search')],
    ['Select menu', select('Channel', 'source', ['Storefront', 'Wholesale', 'Retail'])],
    ['Checkbox', '<label class="w-check"><input type="checkbox" checked> Include tax</label>'],
    [
      'Radio group',
      tools(
        ...['Monthly', 'Yearly'].map(
          (s, i) =>
            `<label class="w-check"><input name="plan" type="radio" ${i ? '' : 'checked'}> ${s}</label>`,
        ),
      ),
    ],
    ['Text area', '<label>Reply<textarea rows="3"></textarea></label>'],
    ['Range', '<label>Priority<input type="range" min="0" max="10"></label>'],
    ['Amount', field('Amount in USD', 'amount', 50, 'number', 'min="1"')],
    [
      'Account row',
      '<div class="w-row"><div><b>Slate Logistics</b><small>Operations</small></div>' +
        go('customer-profile.html', 'Profile') +
        '</div>',
    ],
    ['Responsive table', table('orders', data.orders.slice(0, 2), ['id', 'status', 'total'])],
    ['Dialog', button('sample-dialog', 'Open dialog', 'window')],
    ['Notification', button('notify', 'Show notification', 'bell')],
    [
      'Validated form',
      form(
        'example',
        field('Demo email', 'email', '', 'email', 'required placeholder="name@example.org"'),
        'Validate',
      ),
    ],
    ['Activity entry', tools(icon('clock-history'), '<span>Invoice updated</span>', tag('Paid'))],
    [
      'Split view',
      grid([
        go('action-inbox.html', 'Open queue', 'inbox'),
        '<div><b>Order ready</b><p>Review shipment</p></div>',
      ]),
    ],
    [
      'Loading indicator',
      '<div role="status"><span class="spinner-border" aria-hidden="true"></span> Loading records…</div>',
    ],
  ];
}
export function components() {
  return (
    heading(
      'Component library',
      'Five standalone recipes and 25 examples for the connected workspace.',
      tools(go('starter.html', 'Starter page', 'file-code'), go('layout-builder.html', 'Layout builder', 'columns-gap', true)),
    ) +
    '<div id="recipe-gallery"></div><h2>Workspace components</h2>' +
    grid(examples().map(([name, body], i) => panel(name, body, button('markup', 'HTML', 'code-slash', i))))
  );
}
export function markup(i) {
  const [name, body] = examples()[i];
  show(
    name,
    `<div class="w-stack"><label>HTML<textarea readonly rows="10">${esc(body)}</textarea></label><p>Uses the shared workspace CSS. Interactive actions also require app.mjs.</p>${button('copy', 'Copy HTML', 'clipboard')}</div>`,
  );
}
