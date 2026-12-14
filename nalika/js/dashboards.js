import { dashboardChart } from './chart-theme.js';
import { day, href, steps } from './workspace/model.mjs?v=4.0.0-alpha.21';
import { db, relevant } from './workspace/store.mjs?v=4.0.0-alpha.21';
import { exception } from './workspace/return-model.mjs?v=4.0.0-alpha.21';
import { readCatalog } from './catalog.mjs?v=4.0.0-alpha.21';

const byId = id => document.getElementById(id);
const number = n => n.toLocaleString(NalikaLocale.locale, { maximumFractionDigits: 1 });
const dollars = n => NalikaLocale.money(n);
const sum = values => values.reduce((a, b) => a + b, 0);
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const green = '#66e4c3', purple = '#bd9af2', blue = '#03a9f4', red = '#ec4445';

function node(tag, value, className) {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  if (className) el.className = className;
  return el;
}
function link(path, value) {
  const el = node('a', value);
  el.href = path;
  return el;
}
function icon(name) {
  const el = node('i', null, 'bi bi-' + name);
  el.setAttribute('aria-hidden', 'true');
  return el;
}
function tile(title, value, symbol, ink) {
  const card = node('article', null, 'dash-tile');
  card.dataset.ink = ink;
  const label = node('h2', title);
  label.append(icon(symbol));
  card.append(label, node('p', value, 'nk-metric-value'));
  return card;
}

// Small SVG trends have no dependency on the optional chart library.
function spark(el, values) {
  const low = Math.min(...values), span = Math.max(...values) - low || 1;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  line.setAttribute('viewBox', '0 0 94 36');
  line.setAttribute('aria-hidden', 'true');
  const points = values.map((value, i) => [2 + 90 * i / (values.length - 1), 32 - 28 * (value - low) / span]);
  const path = document.createElementNS(line.namespaceURI, 'path');
  path.setAttribute('d', 'M' + points.join(' L'));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.35');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  line.append(path);
  el.append(line);
}

function plot(id, type, height, labels, series, colors, extra = {}) {
  const target = byId(id);
  const monthly = labels === months;
  labels=labels.map(NalikaLocale.t);
  series=series.map(item=>({...item,name:NalikaLocale.t(item.name)}));
  if (!window.ApexCharts) {
    // All values remain usable with the CDN blocked.
    target.removeAttribute('role');
    const table = node('table', null, 'dash-table');
    table.setAttribute('aria-label', target.getAttribute('aria-label'));
    const heading = table.createTHead().insertRow();
    for (const text of ['Period', ...series.map(row => row.name)]) heading.append(node('th', text));
    const body = table.createTBody();
    labels.forEach((label, i) => {
      const row = body.insertRow();
      row.insertCell().textContent = label;
      for (const item of series) row.insertCell().textContent = item.data[i] ?? '–';
    });
    target.replaceChildren(table);
    return null;
  }
  const { chart, ...rest } = extra;
  const result = dashboardChart(target, {
    chart: {
      type, height, background: 'transparent', fontFamily: 'inherit', foreColor: '#b5c3d7',
      parentHeightOffset: 0, animations: { enabled: false }, toolbar: { show: false },
      zoom: { enabled: false }, ...chart,
    },
    series, colors,
    grid: { borderColor: '#34445b', strokeDashArray: 4, padding: { left: 8, right: 12, bottom: 0 } },
    xaxis: {
      categories: labels, axisBorder: { show: false }, axisTicks: { show: false },
      labels: {
        rotate: 0, hideOverlappingLabels: true, trim: false,
        formatter: value => {
          if (typeof value !== 'string') return value;
          if (value.endsWith(':00')) return parseInt(value, 10) % (target.clientWidth < 430 ? 6 : 3) === 0 ? value : '';
          if (monthly && target.clientWidth < 415 && labels.indexOf(value) % 2 === 1) return '';
          return value;
        },
      },
      tooltip: { enabled: false },
    },
    yaxis: { tickAmount: 4, labels: { formatter: number } },
    dataLabels: { enabled: false },
    stroke: { curve: 'smooth', width: type === 'area' ? 2.6 : 0 },
    fill: type === 'area' ? { type: 'gradient', gradient: { opacityFrom: .37, opacityTo: .03 } } : { opacity: 1 },
    legend: { show: false }, tooltip: { theme: 'dark', shared: true, intersect: false },
    ...rest,
  });
  result.render();
  return result;
}

// One sample trading year feeds totals, trend lines, the chart and the CSV.
// Recent workspace orders and the session catalog are independent live lists.
function sales() {
  const gross = [8200, 11500, 9800, 15300, 12700, 18900, 16100, 23100, 19700, 22800, 18400, 26500];
  const net = [5400, 8900, 6700, 10100, 8600, 13400, 11700, 14900, 13100, 17400, 13500, 19200];
  const orders = [92, 136, 121, 186, 152, 163, 209, 250, 208, 262, 214, 285];
  const returns = [5, 5, 6, 9, 6, 4, 8, 10, 5, 7, 9, 6];
  for (const [label, values, previous, symbol, ink] of [
    ['Gross sales', gross, 166000, 'cash-stack', 'mint'],
    ['Net revenue', net, 127500, 'wallet2', 'iris'],
    ['Orders', orders, 2056, 'bag-check', 'sky'],
    ['Returns', returns, 86, 'arrow-return-left', 'rose'],
  ]) {
    const total = sum(values), delta = 100 * (total / previous - 1);
    const card = tile(label, values === gross || values === net ? dollars(total) : number(total), symbol, ink);
    const trend = node('div', null, 'dash-trend');
    const badge = node('span', null, 'dash-delta ' + ((delta > 0) !== (values === returns) ? 'gain' : 'loss'));
    badge.append(icon(delta > 0 ? 'arrow-up-right' : 'arrow-down-right'),
      node('span', delta > 0 ? 'up ' : 'down ', 'visually-hidden'), number(Math.abs(delta)) + '%');
    trend.append(badge, node('span', 'vs last year', 'dash-comparison'));
    const graph = node('div', null, 'dash-mini');
    spark(graph, values);
    card.append(trend, graph);
    byId('store-totals').append(card);
  }
  const period = byId('nk-chart-period'), measure = byId('sales-measure');
  function view() {
    const quarterly = period.value === 'quarter';
    const currency = measure.value === 'sales';
    const source = currency ? [['Gross sales', gross], ['Net revenue', net]] : [['Orders', orders], ['Returns', returns]];
    const labels = quarterly ? ['Q1', 'Q2', 'Q3', 'Q4'] : months;
    const series = source.map(([name, data]) => ({
      name, data: quarterly ? labels.map((_, i) => sum(data.slice(i * 3, i * 3 + 3))) : data,
    }));
    return { labels, series, currency, unit: quarterly ? 'Quarter' : 'Month' };
  }

  let chart;
  function draw() {
    const { labels, series, currency, unit } = view();
    const description = NalikaLocale.t(series.map(s => s.name).join(' and ') + ' by ' + unit.toLowerCase());
    byId('performance-heading').textContent = currency ? 'Sales performance' : 'Orders and returns';
    byId('curved-line-chart').setAttribute('aria-label', description);
    byId('nk-chart-status').textContent = description;
    byId('sales-key').replaceChildren(...series.map((item, index) => {
      const key = node('span', item.name);
      key.dataset.ink = index ? 'iris' : 'mint';
      return key;
    }));
    const step = (currency ? 5000 : 50) * (unit === 'Month' ? 1 : 3);
    const max = step * Math.ceil(Math.max(...series[0].data) / step);
    const options = {
      yaxis: { min: 0, max, tickAmount: max / step,
        labels: { formatter: n => currency ? NalikaLocale.lang==='en' ? n ? '$' + number(n / 1000) + 'k' : '$0' : NalikaLocale.number(n,{notation:'compact',maximumFractionDigits:1,style:'currency',currency:'USD'}) : number(n) } },
      tooltip: { shared: true, intersect: false, y: { formatter: currency ? dollars : number } },
    };
    if (chart) chart.updateOptions({ series:series.map(item=>({...item,name:NalikaLocale.t(item.name)})), xaxis: { categories: labels.map(NalikaLocale.t) }, ...options }, true, false);
    else chart = plot('curved-line-chart', 'area', 302, labels, series, [green, purple], options);
  }
  draw();
  period.addEventListener('change', draw);
  measure.addEventListener('change', draw);
  byId('nk-export-sales').addEventListener('click', () => {
    const { labels, series, unit } = view();
    const rows = [[unit, ...series.map(item => item.name)],
      ...labels.map((label, i) => [label, ...series.map(item => item.data[i])])];
    const csv = rows.map(row => row.join(',')).join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const file = link(url, 'Export');
    file.download = 'nalika-' + measure.value + '-report.csv';
    file.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

function storeLists() {
  const { customers, orders, returns } = db.load().data;
  const count = byId('return-count');
  if (count) count.textContent = String(returns.filter(r => exception(r)).length);
  const body = byId('store-orders');
  body.replaceChildren();
  for (const order of orders.slice(0, 5)) {
    const row = body.insertRow();
    const customer = customers.find(c => c.id === order.customer);
    const badge = node('span', order.status, 'dash-tag');
    badge.dataset.state = order.status;
    row.insertCell().append(link(href('orders', order.id), order.id));
    const client = link(href('customers', order.customer), customer?.name ?? order.customer);
    const initials = node('span', client.textContent.split(' ').map(part => part[0]).join('').slice(0, 2), 'dash-avatar');
    initials.dataset.ink = ['sky', 'iris', 'mint', 'gold', 'rose'][row.sectionRowIndex];
    initials.setAttribute('aria-hidden', 'true');
    client.prepend(initials);
    row.insertCell().append(client);
    row.insertCell().append(badge);
    row.insertCell().textContent = dollars(order.total);
  }
  const products = byId('store-products');
  products.replaceChildren();
  const top = readCatalog().slice().sort((a, b) => b.gross - a.gross).slice(0, 5);
  for (const item of top) {
    const li = node('li');
    const [symbol, ink] = { 5: ['watch', 'iris'], 6: ['headphones', 'mint'], 7: ['camera', 'sky'] }[item.picture];
    const img = icon(symbol);
    img.dataset.ink = ink;
    const name = link('product-edit.html?id=' + encodeURIComponent(item.id), item.name);
    name.append(node('small', number(item.sold) + ' sold'));
    li.append(img, name, node('strong', dollars(item.gross / 100)));
    products.append(li);
  }
  if (!top.length) products.append(node('li', 'No products in the catalog.'));
}

function monitoring() {
  for (const mini of document.querySelectorAll('[data-points]')) spark(mini, mini.dataset.points.split(' ').map(Number));
  plot('analyticsAudienceChart', 'area', 302, months, [
    { name: 'Users', data: [4200, 4800, 5100, 4900, 5600, 6200, 5800, 6400, 7100, 6800, 7400, 7900] },
    { name: 'Sessions', data: [6300, 7200, 7600, 7300, 8400, 9300, 9600, 10600, 10200, 11100, 11800] },
  ], [green, blue], { yaxis: { min: 0, max: 12000, tickAmount: 4, labels: { formatter: number } } });
  const response = [95, 98, 89, 84, 92, 90, 110, 108, 121, 134, 125, 146, 133, 129, 165, 192, 154, 138, 126, 118, 125, 112, 106, 92];
  byId('avg-latency').textContent = Math.round(sum(response) / response.length) + ' ms';
  plot('responseTimeChart', 'area', 184, response.map((_, h) => h + ':00'),
    [{ name: 'Response (ms)', data: response }], [blue]);
  plot('errorRateChart', 'bar', 184, ['404', '500', '502', '503', 'Timeout'],
    [{ name: 'Errors', data: [142, 28, 12, 8, 5] }], [red], {
      plotOptions: { bar: { horizontal: true, borderRadius: 3, barHeight: '48%' } },
      yaxis: { labels: { show: true } },
    });

  const peaks = [6, 4, 3, 5, 7, 8, 12, 21, 33, 45, 59, 52, 48, 62, 70, 65, 53, 46, 34, 39, 38, 29, 21, 14];
  const hours = peaks.map((_, i) => i + ':00');
  const activity = ['Sun', 'Sat', 'Fri', 'Thu', 'Wed', 'Tue', 'Mon'].map((name, i) => ({
    name, data: peaks.map((n, j) => Math.round(n * (i < 2 ? .4 : .96) + 10 * Math.sin(i + j) ** 2)),
  }));
  plot('activityHeatmap', 'heatmap', 255, hours, activity, [green], {
    stroke: { width: 2, colors: ['#1b2a47'] },
    yaxis: { reversed: false },
    plotOptions: { heatmap: { enableShades: false, radius: 3, colorScale: { ranges: [
      { from: 0, to: 15, color: '#243c46', name: 'Low' },
      { from: 16, to: 35, color: '#236560', name: 'Medium' },
      { from: 36, to: 55, color: '#34a78c', name: 'High' },
      { from: 56, to: 80, color: '#63dfbf', name: 'Very high' },
    ] } } },
  });
}

if (byId('store-totals')) {
  sales();
  storeLists();
  window.addEventListener('storage', e => { if (relevant(e)) storeLists(); });
  window.addEventListener('pageshow', e => { if (e.persisted) storeLists(); });
}
if (byId('analyticsAudienceChart')) monitoring();

import {previewRole,can} from './workspace/access-model.mjs?v=4.0.0-alpha.21';
function projects() {
  let allowMoves=true;
  const tones = ['sky', 'iris', 'gold', 'mint'];
  const date = value => new Date(value + 'T00:00:00Z').toLocaleDateString(NalikaLocale.locale, {
    month: 'short', day: 'numeric', timeZone: 'UTC',
  });
  const lanes = byId('dash-lanes');
  let offset = 0;
  let sortables = [];
  function change(id, status) {
    const task = db.load().data.tasks.find(t => t.id === id);
    if (!task || !steps.includes(status)) return refresh();
    let message = '';
    if (task.status !== status) {
      try {
        db.change('tasks', id, { status }, 'Moved task to ' + status);
        message = task.name + ' moved to ' + status + '.';
      } catch {
        message = 'Allow local storage to save task changes.';
      }
    }
    refresh();
    if(allowMoves)byId('task-feedback').textContent = message;
    Array.from(lanes.querySelectorAll('li')).find(el => el.dataset.task === id)?.querySelector('select').focus();
  }
  function card(task, project) {
    const item = node('li', null, 'dash-task');
    item.dataset.task = task.id;
    const label = node('div');
    label.append(node('small', project?.name || 'Project'));
    if (window.Sortable && allowMoves) label.append(icon('grip-vertical'));
    const controls = node('div');
    const avatar = node('span', task.owner.split(' ').map(s => s[0]).join(''), 'dash-avatar');
    avatar.title = task.owner;
    avatar.setAttribute('aria-label', task.owner);
    const select = node('select');
    select.disabled=!allowMoves;
    select.setAttribute('aria-label', 'Status for ' + task.name);
    for (const step of steps) select.add(new Option(step, step, false, step === task.status));
    select.addEventListener('change', () => change(task.id, select.value));
    controls.append(avatar, select);
    item.append(label, link(href('tasks', task.id), task.name), controls);
    return item;
  }
  function schedule() {
    const { tasks } = db.load().data;
    const start = day(offset), end = day(offset + 6);
    byId('schedule-range').textContent = date(start) + ' – ' + date(end);
    const list = byId('dash-schedule');
    list.replaceChildren();
    for (const task of tasks.filter(t => t.status !== 'Done' && t.date >= start && t.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date))) {
      const row = node('li');
      const name = link(href('tasks', task.id), task.name);
      name.append(node('small', task.owner));
      row.append(name, node('strong', date(task.date)));
      list.append(row);
    }
    if (!list.childElementCount) list.append(node('li', 'No open tasks due this week.'));
  }
  for (const btn of document.querySelectorAll('[data-week]')) {
    btn.addEventListener('click', () => {
      offset += Number(btn.dataset.week) * 7;
      schedule();
    });
  }
  function refresh() {
    const {data,activity}=db.load();
    const {tasks,projects}=data;
    allowMoves=can(previewRole(),'projects',data);
    if(!allowMoves)byId('task-feedback').textContent=previewRole()+' preview · Read-only tasks. Change your preview in Team.';
    const totals = byId('project-totals');
    totals.replaceChildren();
    sortables.forEach(instance => instance.destroy());
    sortables = [];
    lanes.replaceChildren();
    steps.forEach((step, index) => {
      const group = tasks.filter(task => task.status === step);
      const summary = tile(step, group.length, ['list-task', 'hourglass-split', 'eye', 'check2-circle'][index], tones[index]);
      const meter = node('div', null, 'dash-progress');
      const fill = node('span');
      fill.style.width = 100 * group.length / Math.max(1, tasks.length) + '%';
      meter.append(fill);
      summary.append(meter);
      totals.append(summary);
      const lane = node('section', null, 'dash-lane');
      lane.dataset.ink = tones[index];
      const title = node('h3', step);
      title.append(node('span', group.length));
      const list = node('ul');
      for (const task of group) list.append(card(task, projects.find(p => p.id === task.project)));
      lane.append(title, list);
      lanes.append(lane);
      if (window.Sortable && allowMoves) {
        sortables.push(new Sortable(list, {
          group: 'dashboard', handle: '.bi-grip-vertical', sort: false, forceFallback: true, fallbackOnBody: true,
          onAdd: event => queueMicrotask(() => change(event.item.dataset.task, step)),
        }));
      }
    });
    schedule();
    const recent = byId('dash-activity');
    recent.replaceChildren();
    for (const event of activity.filter(e => e.kind === 'tasks').slice(0, 7)) {
      const task = tasks.find(t => t.id === event.id);
      if (!task) continue;
      const li = node('li');
      const a = link(href('tasks', task.id), task.name);
      a.append(node('small', event.title));
      li.append(a, node('small', new Date(event.time).toLocaleTimeString(NalikaLocale.locale, { hour: '2-digit', minute: '2-digit' })));
      recent.append(li);
    }
    const heading = recent.closest('section').querySelector('h2');
    const more = recent.closest('section').querySelector('a');
    if (!recent.childElementCount) {
      heading.textContent = 'Completed tasks';
      more.href = 'kanban-board.html?status=Done';
      for (const task of tasks.filter(t => t.status === 'Done')) {
        const li = node('li');
        const a = link(href('tasks', task.id), task.name);
        a.append(node('small', task.owner));
        li.append(a, icon('check-circle'));
        recent.append(li);
      }
      if (!recent.childElementCount) recent.append(node('li', 'Move a task to see its history here.'));
    } else {
      heading.textContent = 'Recent activity';
      more.href = 'activity-center.html';
    }
  }
  refresh();
  window.addEventListener('storage', e => { if (relevant(e)) refresh(); });
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  plot('pmTaskStatusChart', 'bar', 275, ['S9', 'S10', 'S11', 'S12', 'S13', 'S14'], [
    { name: 'Completed', data: [14, 18, 16, 20, 15, 18] },
    { name: 'In progress', data: [4, 3, 5, 3, 6, 4] },
    { name: 'Blocked', data: [1, 2, 1, 0, 2, 1] },
    { name: 'Carryover', data: [2, 1, 3, 2, 1, 3] },
  ], [green, blue, red, '#f8ac59'], {
    chart: { stacked: true }, plotOptions: { bar: { columnWidth: '47%', borderRadius: 3 } },
    legend: { show: true, position: 'bottom' },
  });
  plot('pmBurndownChart', 'line', 275, Array.from({ length: 15 }, (_, i) => i + 1), [
    { name: 'Ideal', data: [42, 39, 36, 33, 30, 27, 24, 21, 18, 15, 12, 9, 6, 3, 0] },
    { name: 'Actual', data: [42, 40, 38, 35, 34, 30, 28, 26, 22, 20, 18, null, null, null, null] },
  ], ['#94a6bf', purple], {
    stroke: { width: [2, 3], dashArray: [5, 0], curve: 'smooth' },
    legend: { show: true, position: 'bottom' },
  });
}

if (byId('dash-lanes')) projects();
