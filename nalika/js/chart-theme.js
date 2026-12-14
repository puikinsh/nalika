// Chart libraries resolve their palette when they draw, outside the CSS cascade.
const root = document.documentElement;
const tokens = {
  '#24caa1': 'green', '#00c292': 'green', '#66e4c3': 'green',
  '#ab8ce4': 'purple', '#bd9af2': 'purple',
  '#03a9f4': 'blue', '#03a9f3': 'blue', '#ec4445': 'red',
  '#f8ac59': 'amber', '#ffc107': 'amber',
};

function palette() {
  const style = getComputedStyle(root);
  const css = name => style.getPropertyValue('--nk-' + name).trim();
  const light = root.dataset.bsTheme === 'light';
  const ink = (value) => {
    if (!light || typeof value !== 'string') return value;
    if (tokens[value]) return css('chart-' + tokens[value]);
    return ({
      '#1b2a47': css('surface'),
      '#8e8e8e': css('chart-label'),
      '#5a6a7f': css('muted'),
      'rgba(255,255,255,0.06)': css('chart-line'),
    })[value] || value;
  };
  return { light, ink, css };
}

export function dashboardChart(element, config) {
  if (NalikaLocale.lang !== 'en') {
    if(config.labels) config.labels=config.labels.map(NalikaLocale.t);
    if(config.xaxis?.categories)config.xaxis.categories=config.xaxis.categories.map(NalikaLocale.t);
    for(const entry of config.series || [])if(entry?.name)entry.name=NalikaLocale.t(entry.name);
  }
  function colors() {
    const { light, ink, css } = palette();
    const update = {
      chart: { foreColor: light ? css('chart-label') : config.chart.foreColor || '#b5c3d7' },
      colors: config.colors.map(ink),
      tooltip: { theme: light ? 'light' : 'dark' },
      legend: { labels: { colors: light ? css('chart-label') : config.legend?.labels?.colors || '#b5c3d7' } },
    };
    if (config.grid?.borderColor) {
      update.grid = { borderColor: light ? css('chart-line') : config.grid.borderColor };
    }
    if (config.stroke?.colors) update.stroke = { colors: config.stroke.colors.map(ink) };
    if (config.chart.type === 'radialBar') {
      update.plotOptions = { radialBar: {
        track: { background: light ? css('raised') : '#1e3154' },
        dataLabels: { name: { color: css('muted') }, value: { color: css('text') } },
      }};
    }
    if (config.chart.type === 'heatmap') {
      const shades = ['#dff4ef', '#96daca', '#41ab97', '#08765f'];
      const ranges = config.plotOptions.heatmap.colorScale.ranges.map((range, i) =>
        ({ ...range, color: light ? shades[i] : range.color }));
      update.plotOptions = { heatmap: { colorScale: { ranges } } };
    }
    return update;
  }
  // Keep the source palette intact so the user can switch in both directions.
  function merge(base, patch) {
    const next = { ...base };
    for (const [key, value] of Object.entries(patch)) {
      next[key] = value && typeof value === 'object' && !Array.isArray(value)
        ? merge(base?.[key], value)
        : value;
    }
    return next;
  }
  const settings = root.dataset.bsTheme === 'light' ? merge(config, colors()) : config;
  const chart = new ApexCharts(element, settings);
  // Pass only color options on changes so period and data selections survive.
  document.addEventListener('nalika:theme', () => chart.updateOptions(colors(), false, false, false));
  return chart;
}

function updateCanvasCharts() {
  if (!window.Chart?.instances) return;
  const { light, ink, css } = palette();
  const label = light ? css('chart-label') : '#8e8e8e';
  const line = light ? css('chart-line') : 'rgba(255,255,255,0.06)';
  Chart.defaults.color = label;
  Chart.defaults.borderColor = line;
  for (const chart of Object.values(Chart.instances)) {
    const options = chart.options;
    if(NalikaLocale.lang!=='en'){
      options.locale=NalikaLocale.locale;
      if(chart.data.labels)chart.data.labels=chart.data.labels.map(NalikaLocale.t);
      for(const row of chart.data.datasets)if(row.label)row.label=NalikaLocale.t(row.label);
      for(const name of ['legend','tooltip'])if(options.plugins[name]){
        options.plugins[name].rtl=NalikaLocale.rtl;
        options.plugins[name].textDirection=document.documentElement.dir;
      }
    }
    if (options.plugins.legend) options.plugins.legend.labels.color = label;
    for (const scale of Object.values(options.scales || {})) {
      if (scale.ticks) scale.ticks.color = label;
      if (scale.grid) scale.grid.color = line;
      if (scale.pointLabels) scale.pointLabels.color = label;
      if (scale.title) scale.title.color = label;
    }
    for (const series of chart.data.datasets) {
      for (const key of ['backgroundColor', 'borderColor']) {
        const color = series[key];
        if (typeof color !== 'string' && !Array.isArray(color)) continue;
        if (!originals.has(series)) originals.set(series, {});
        const original = originals.get(series);
        original[key] ??= color;
        series[key] = Array.isArray(original[key]) ? original[key].map(ink) : ink(original[key]);
      }
    }
    chart.update('none');
  }
}
const originals = new WeakMap();
document.addEventListener('nalika:theme', updateCanvasCharts);
if (root.dataset.bsTheme === 'light'||NalikaLocale.lang!=='en') updateCanvasCharts();
