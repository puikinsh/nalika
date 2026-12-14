// Network-independent rendering uses the same series as the dashboard and CSV.
const { t, number, money } = NalikaLocale;
const palette = [
  'var(--nk-chart-green, #66e4c3)',
  'var(--nk-chart-purple, #bd9af2)',
  'var(--nk-chart-blue, #68bcff)',
  'var(--nk-chart-amber, #ffc568)',
];
const el = (tag, text) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
};
function svg(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text != null) node.textContent = text;
  return node;
}
export function drawSpark(root, data, color) {
  const chart = svg('svg', {
    viewBox: '0 0 180 52',
    width: '100%',
    height: 52,
    role: 'img',
    'aria-label': data.map((n) => number(n)).join(' · '),
  });
  const low = Math.min(...data),
    span = Math.max(...data) - low || 1;
  const points = data.map((n, i) => [
    2 + (i * 176) / Math.max(1, data.length - 1),
    46 - (40 * (n - low)) / span,
  ]);
  chart.append(
    svg('path', { d: 'M' + points.join(' L') + ' V52 H2 Z', fill: color, opacity: 0.09 }),
    svg('polyline', {
      points: points.join(' '),
      fill: 'none',
      stroke: color,
      'stroke-width': 2.4,
      'stroke-linejoin': 'round',
    }),
  );
  root.replaceChildren(chart);
}
function seriesTable(labels, series, format, title) {
  const area = el('div');
  area.className = 'nk-values';
  area.tabIndex = 0;
  area.setAttribute('role', 'region');
  area.setAttribute('aria-label', title);
  const table = el('table');
  const heading = table.createTHead().insertRow();
  for (const label of [t('Period'), ...series.map((s) => s.name)]) heading.append(el('th', label));
  const body = table.createTBody();
  labels.forEach((label, i) => {
    const row = body.insertRow();
    row.append(el('th', label));
    for (const item of series) row.insertCell().textContent = format(item.data[i]);
  });
  area.append(table);
  return area;
}
// Changing the plot height during a ResizeObserver callback can trigger a loop in WebKit.
const renderers = new WeakMap();
const resize = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const state = renderers.get(target);
    const width = Math.floor(contentRect.width);
    if (!state || width <= 0 || state.width === width) continue;
    state.width = width;
    cancelAnimationFrame(state.frame);
    state.frame = requestAnimationFrame(() => {
      if (target.isConnected) state.render(width);
    });
  }
});
export function drawLocal(root, labels, series, { type, height, colors, extra }) {
  // Use the series colors from the dashboard, including the corresponding key in each theme.
  const tones = {
    '#66e4c3': palette[0],
    '#bd9af2': palette[1],
    '#03a9f4': palette[2],
    '#ec4445': 'var(--nk-chart-red, #fe8484)',
    '#f8ac59': palette[3],
  };
  const inks = colors.map((color) => tones[color] || color);
  const title = root.getAttribute('aria-label') || t('View chart data');
  const cash = root.id === 'curved-line-chart' && document.querySelector('#sales-measure').value === 'sales';
  const format = (n) => (n == null ? '—' : cash ? money(n) : number(n));
  const heat = type === 'heatmap';
  const stack = extra.chart?.stacked;
  const max = Math.max(
    1,
    extra.yaxis?.max || 0,
    ...labels.map((_, i) =>
      stack ? series.reduce((sum, s) => sum + s.data[i], 0) : Math.max(...series.map((s) => s.data[i] || 0)),
    ),
  );
  const chart = el('div');
  chart.className = 'nk-local-plot';
  chart.dir = 'ltr';
  const details = el('details');
  details.className = 'nk-chart-readout';
  details.append(el('summary', t('View chart data')), seriesTable(labels, series, format, title));
  root.removeAttribute('role');
  const previous = root.querySelector('.nk-local-plot');
  if (previous) resize.unobserve(previous);
  root.classList.add('nk-local-chart');
  root.replaceChildren(chart);
  if (extra.legend?.show) {
    const key = el('div');
    key.className = 'nk-local-key';
    series.forEach((s, i) => {
      const label = el('span', s.name);
      label.style.setProperty('--swatch', inks[i]);
      key.append(label);
    });
    root.append(key);
  }
  root.append(details);
  function render(width) {
    const w = Math.floor(width);
    const maxHeight = Math.min(height - 35, Math.max(160, w * 0.49));
    const start = heat ? 42 : cash ? 74 : 47,
      end = w - 20,
      top = 14,
      bottom = maxHeight - 24;
    const plot = end - start;
    const bars = heat || type === 'bar';
    const step = plot / Math.max(1, labels.length - (bars ? 0 : 1));
    const x = (i) => start + (bars ? 0.5 : 0) * step + i * step;
    const y = (n) => bottom - (n / max) * (bottom - top);
    const graph = svg('svg', { viewBox: '0 0 ' + w + ' ' + maxHeight, role: 'img', 'aria-label': title });
    const label = (x, y, text, anchor = 'middle') =>
      graph.append(svg('text', { x, y, fill: 'currentColor', 'text-anchor': anchor, 'font-size': 11 }, text));
    if (!heat)
      for (let tick = 0; tick <= 4; tick++) {
        const n = Math.round((max * tick) / 4);
        graph.append(
          svg('line', {
            x1: start,
            x2: end,
            y1: y(n),
            y2: y(n),
            stroke: 'currentColor',
            opacity: 0.22,
            'stroke-dasharray': '4 4',
          }),
        );
        label(start - 8, y(n) + 4, cash ? money(n) : number(n), 'end');
      }
    const stride = Math.max(1, Math.ceil(50 / step));
    labels.forEach((name, i) => {
      if (i % stride === 0) label(x(i), bottom + 18, t(name));
    });
    const totals = labels.map(() => 0);
    series.forEach((s, j) => {
      const color = inks[j % inks.length];
      const rowHeight = (bottom - top) / series.length;
      if (heat) label(start - 7, top + rowHeight * (j + 0.63), s.name, 'end');
      const coords = [];
      s.data.forEach((value, i) => {
        if (value == null) return;
        const description = [labels[i], s.name, format(value)].join(' · ');
        if (bars) {
          const base = totals[i];
          const rect = heat
            ? svg('rect', {
                x: x(i) - step / 2,
                y: top + j * rowHeight,
                width: Math.max(1, step - 1),
                height: rowHeight - 2,
                rx: 2,
                fill: palette[0],
                opacity: 0.1 + (0.9 * value) / max,
              })
            : svg('rect', {
                x: x(i) - step * 0.29,
                y: y(value + base),
                width: step * 0.58,
                height: bottom - y(value),
                rx: 2,
                fill: color,
              });
          rect.append(svg('title', {}, description));
          graph.append(rect);
          if (stack) totals[i] += value;
        } else coords.push([x(i), y(value), description]);
      });
      if (!coords.length) return;
      const path = 'M' + coords.map(([a, b]) => a + ',' + b).join(' L');
      if (type === 'area')
        graph.append(
          svg('path', { d: path + ' V' + bottom + ' H' + start + ' Z', fill: color, opacity: 0.075 }),
        );
      graph.append(
        svg('path', {
          d: path,
          stroke: color,
          'stroke-width': 2.5,
          'stroke-linejoin': 'round',
          fill: 'none',
        }),
      );
      for (const [cx, cy, description] of coords) {
        const point = svg('circle', { cx, cy, r: 3, fill: color });
        point.append(svg('title', {}, description));
        graph.append(point);
      }
    });
    chart.replaceChildren(graph);
  }
  renderers.set(chart, { render });
  resize.observe(chart);
}

// A blocked canvas library still leaves the original values and series labels available.
export function drawExample(canvas, config) {
  if (window.Chart) return new window.Chart(canvas, config);
  const rows = config.data.datasets.map((s, i) => ({
    name: t(s.label || t('Series') + ' ' + number(i + 1)),
    data: s.data,
  }));
  const labels =
    config.data.labels ||
    Array.from({ length: Math.max(...rows.map((s) => s.data.length)) }, (_, i) => number(i + 1));
  const wrapper = el('div');
  wrapper.className = 'nk-example-values';
  canvas.replaceWith(wrapper);
  if (canvas.height === 35 && rows[0].data.every(Number.isFinite)) {
    drawSpark(wrapper, rows[0].data, palette[0]);
    return;
  }
  const format = (n) =>
    n == null
      ? '—'
      : Array.isArray(n)
        ? n.map(format).join(' – ')
        : typeof n === 'object'
          ? Object.entries(n)
              .map(([k, v]) => k + ' ' + format(v))
              .join(' · ')
          : number(n);
  wrapper.append(seriesTable(labels.map(t), rows, format, t('View chart data')));
}
