// An isolated sample catalog. Customer data, reviews and payment details never enter this store.
import { money } from './demo-cart.mjs?v=4.0.0-alpha.21';

const key = 'nalika.catalog.v1';
const seed = [
  ['Field Watch', 'Watches', 5, 15, 50, 0, 'Active'],
  ['Studio Headphones', 'Audio', 6, 17, 60, 42, 'Paused'],
  ['Compact Camera', 'Cameras', 7, 15, 70, 5, 'Disabled'],
  ['Classic Watch', 'Watches', 5, 12, 120, 26, 'Active'],
  ['Wireless Headphones', 'Audio', 6, 18, 30, 0, 'Active'],
  ['Travel Camera', 'Cameras', 7, 10, 400, 18, 'Paused'],
].map(([name, category, picture, price, sold, stock, status], i) => ({
  id: String(i + 1), name, category, picture, price, sale: null, sold, gross: price * sold * 100, stock, status, copy: '',
}));
const byId = id => document.getElementById(id);
export function readCatalog() {
  try {
    const data = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(data) && data.every(item => item && [5, 6, 7].includes(item.picture)
      && ['Active', 'Paused', 'Disabled'].includes(item.status)
      && ['id', 'name', 'category', 'copy'].every(k => typeof item[k] === 'string')
      && [item.price, item.stock, item.sold, item.gross, item.sale ?? 0].every(Number.isFinite))) return data;
  } catch { /* Start with samples if storage is unavailable. */ }
  return seed;
}
function save(items) {
  try {
    sessionStorage.setItem(key, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}

function list() {
  let items = readCatalog();
  const search = byId('catalog-search');
  const body = byId('catalog-items');
  const notice = byId('catalog-message');
  const undo = byId('catalog-undo');
  let last;
  function render() {
    body.replaceChildren();
    const term = search.value.toLowerCase().trim();
    for (const item of items) {
      if (!`${item.name} ${item.category}`.toLowerCase().includes(term)) continue;
      const row = byId('catalog-row').content.firstElementChild.cloneNode(true);
      row.querySelector('img').src = `img/new-product/${item.picture}-small.svg`;
      row.querySelector('strong').textContent = item.name;
      row.querySelector('small').textContent = item.category;
      const badge = row.querySelector('.nk-stock');
      badge.dataset.status = badge.textContent = item.status;
      row.cells[2].textContent = item.sold.toLocaleString(NalikaLocale.locale);
      row.cells[3].textContent = money(item.gross);
      row.cells[4].textContent = item.stock ? `${item.stock} left` : 'Sold out';
      row.cells[5].textContent = money(Math.round((item.sale ?? item.price) * 100));
      const edit = row.querySelector('a');
      edit.href = 'product-edit.html?id=' + encodeURIComponent(item.id);
      edit.setAttribute('aria-label', 'Edit ' + item.name);
      const remove = row.querySelector('button');
      remove.setAttribute('aria-label', 'Remove ' + item.name);
      remove.addEventListener('click', () => {
        const next = items.filter(other => other !== item);
        if (!save(next)) {
          notice.textContent = 'Allow session storage to change the catalog.';
          return;
        }
        last = items;
        items = next;
        notice.textContent = `Removed ${item.name}.`;
        undo.hidden = false;
        render();
        undo.focus();
      });
      body.append(row);
    }
    byId('catalog-count').textContent = `${body.rows.length} of ${items.length} products`;
    byId('catalog-empty').hidden = body.rows.length > 0;
  }
  undo.addEventListener('click', () => {
    if (!last || !save(last)) return;
    items = last;
    last = null;
    undo.hidden = true;
    notice.textContent = 'Product restored.';
    render();
    search.focus();
  });
  search.addEventListener('input', render);
  search.disabled = false;
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    items = readCatalog();
    undo.hidden = true;
    notice.textContent = '';
    render();
  });
  render();
}

function editor() {
  const items = readCatalog();
  const id = new URLSearchParams(location.search).get('id');
  const item = items.find(row => row.id === id);
  const form = byId('catalog-form');
  const message = byId('editor-message');
  if (id && !item) {
    message.textContent = 'Product unavailable. Return to the product list to choose another.';
    return;
  }
  if (item) {
    byId('item-name').value = item.name;
    byId('item-category').value = item.category;
    byId('item-copy').value = item.copy;
    byId('item-qty').value = item.stock;
    byId('item-price').value = item.price;
    byId('item-sale').value = item.sale ?? '';
    byId('availability').value = item.status;
    document.querySelector(`[name=picture][value="${item.picture}"]`).checked = true;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = byId('item-name').value.trim();
    const category = byId('item-category').value.trim();
    const price = byId('item-price').valueAsNumber;
    const sale = byId('item-sale').valueAsNumber || null;
    if (!name || !category || (sale && sale >= price)) {
      message.textContent = !name || !category ? 'Enter a name and a category.' : 'Sale price must be below regular price.';
      byId(!name ? 'item-name' : !category ? 'item-category' : 'item-sale').focus();
      return;
    }
    const result = {
      id: item?.id ?? String(Date.now()), name, category, price, sale, sold: item?.sold ?? 0, gross: item?.gross ?? 0,
      stock: byId('item-qty').valueAsNumber, copy: byId('item-copy').value.trim(),
      picture: Number(document.querySelector('[name=picture]:checked').value),
      status: byId('availability').value,
    };
    const next = item ? items.map(row => row === item ? result : row) : [result, ...items];
    if (save(next)) location.assign('product-list.html');
    else message.textContent = 'Allow session storage to save this example.';
  });
  byId('catalog-fields').disabled = false;
  form.querySelector('button[type=submit]').disabled = false;
}
if (byId('catalog-items')) list();
if (byId('catalog-form')) editor();
