// Keep display strings separate from the sortable numeric and YYYYMMDD keys.
const table = document.querySelector('#dataTable');
const area = table.closest('.nk-table-scroll');
const root = area.parentElement;
root.classList.add('datatable-wrapper');
const topBar = document.createElement('div');
topBar.className = 'datatable-top';
topBar.innerHTML =
  '<div class="datatable-dropdown"><label><select class="form-control datatable-selector"><option>5</option><option selected>10</option><option>15</option><option>20</option></select> Entries per page</label></div><div class="datatable-search"><input type="search" class="form-control datatable-input" aria-label="Search products" placeholder="Search..."></div>';
const bottom = document.createElement('div');
bottom.className = 'nk-table-pages';
bottom.innerHTML =
  '<span role="status"></span><button type="button" class="nk-action">Previous</button><button type="button" class="nk-action">Next</button>';
area.before(topBar);
area.after(bottom);
const [back, next] = bottom.querySelectorAll('button');
const size = topBar.querySelector('select');
const query = topBar.querySelector('input');
const { normalizeDigits, t, number, locale } = NalikaLocale;
const normalize = (s) => normalizeDigits(s).trim().toLocaleLowerCase(locale);
const body = table.tBodies[0];
const records = Array.from(body.rows);
const columns = Array.from(table.tHead.rows[0].cells);
const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
let column = 0,
  ascending = true,
  page = 0;
const key = (r) => r.cells[column].dataset.order || normalize(r.cells[column].textContent);
function render() {
  const term = normalize(query.value);
  const rows = records.filter(
    (r) => !term || Array.from(r.cells).some((c) => normalize(c.textContent).includes(term)),
  );
  rows.sort((a, b) => (ascending ? 1 : -1) * collator.compare(key(a), key(b)));
  const start = page * Number(size.value),
    end = Math.min(start + Number(size.value), rows.length);
  body.replaceChildren(...rows.slice(start, end));
  if (!rows.length) {
    const empty = body.insertRow().insertCell();
    empty.colSpan = columns.length;
    empty.textContent = t('No entries match your search');
  }
  bottom.firstElementChild.textContent = rows.length
    ? t('Showing {start} to {end} of {rows} entries')
        .replace('{start}', number(start + 1))
        .replace('{end}', number(end))
        .replace('{rows}', number(rows.length))
    : t('No entries found');
  back.disabled = page === 0;
  next.disabled = end === rows.length;
}
columns.forEach((th, index) => {
  if (th.dataset.sortable === 'false') return;
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = th.textContent;
  th.replaceChildren(control);
  control.addEventListener('click', () => {
    ascending = th.getAttribute('aria-sort') !== 'ascending';
    columns.forEach((c) => c.removeAttribute('aria-sort'));
    th.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
    column = index;
    page = 0;
    render();
  });
});
query.addEventListener('input', () => {
  page = 0;
  render();
});
size.addEventListener('change', () => {
  page = 0;
  render();
});
back.addEventListener('click', () => {
  page--;
  render();
});
next.addEventListener('click', () => {
  page++;
  render();
});
render();
