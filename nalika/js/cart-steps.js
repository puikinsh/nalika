import { Tab } from '../../vendor/bootstrap/6.0.0-alpha.2/js/bootstrap.bundle.min.js';
import { defaults, money, products, readCart, saveCart, totals, validQty } from './demo-cart.mjs?v=4.0.0-alpha.16';

const rows = document.querySelector('#cart-rows');
const status = document.querySelector('#cart-message');
const undo = document.querySelector('#cart-undo');
const reset = document.querySelector('#cart-reset');
let cart = readCart();
let removed;

function summarize() {
  const { count, amount } = totals(cart);
  document.querySelector('#cart-summary').textContent = `${count} ${count === 1 ? 'item' : 'items'} · ${money(amount)}`;
  for (const control of document.querySelectorAll('#cartSteps button:not(#step1-tab), #step1 [data-cart-target]')) {
    control.disabled = !count;
  }
  document.querySelector('.product-list-cart').hidden = !count;
  document.querySelector('#empty-cart').hidden = !!count;
}

function persist() {
  document.querySelector('#cart-local-only').hidden = saveCart(cart);
  summarize();
}

function render() {
  for (const row of rows.querySelectorAll('[data-id]')) row.remove();
  for (const id of Object.keys(products)) {
    if (!cart[id]) continue;
    const [name, cents, icon, variant] = products[id];
    const label = `${name} (${variant})`;
    const tr = rows.insertRow();
    tr.dataset.id = id;
    // The catalog is fixed and local. The validated integer is the only variable user value.
    tr.innerHTML = `<td><i aria-hidden="true" class="bi bi-${icon} nk-item-icon"></i></td>
      <td><h2>${name}</h2><p>${variant} · ${money(cents)} each</p></td>
      <td><input aria-label="Quantity for ${label}" class="form-control" type="number" inputmode="numeric" min="1" max="99" required value="${cart[id]}"></td>
      <td class="nk-line-total">${money(cents * cart[id])}</td>
      <td><div class="nk-item-actions">
        <button type="button" class="pd-setting-ed" data-edit aria-label="Edit quantity for ${label}"><i aria-hidden="true" class="bi bi-pencil-square"></i></button>
        <button type="button" class="pd-setting-ed" data-remove aria-label="Remove ${label}"><i aria-hidden="true" class="bi bi-trash"></i></button>
      </div></td>`;
  }
  summarize();
}

function commit(input) {
  const tr = input.closest('[data-id]');
  const id = tr.dataset.id;
  const quantity = input.valueAsNumber;
  if (!validQty(quantity)) return false;
  cart[id] = quantity;
  tr.querySelector('.nk-line-total').textContent = money(quantity * products[id][1]);
  persist();
  return true;
}

rows.addEventListener('input', ({ target }) => {
  if (target.matches('input')) commit(target);
});
rows.addEventListener('focusout', ({ target }) => {
  if (!target.matches('input') || !target.isConnected) return;
  const id = target.closest('[data-id]').dataset.id;
  if (!validQty(target.valueAsNumber)) {
    status.textContent = 'Quantity must be between 1 and 99. The previous value was restored.';
  }
  target.value = cart[id];
});
rows.addEventListener('keydown', (event) => {
  if (event.target.matches('input') && event.key === 'Enter') event.target.blur();
});
rows.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const tr = button.closest('[data-id]');
  const id = tr.dataset.id;
  if (button.hasAttribute('data-edit')) {
    const field = tr.querySelector('input');
    field.focus();
    field.select();
    return;
  }
  removed = [id, cart[id]];
  delete cart[id];
  tr.remove();
  persist();
  status.textContent = `Removed ${products[id][0]} (${products[id][3]}).`;
  undo.hidden = false;
  undo.focus();
});

undo.addEventListener('click', () => {
  const [id, qty] = removed;
  cart[id] = qty;
  undo.hidden = true;
  removed = null;
  render();
  persist();
  status.textContent = 'Item restored.';
  rows.querySelector(`[data-id="${id}"] input`).focus();
});

reset.addEventListener('click', () => {
  cart = defaults();
  removed = null;
  undo.hidden = true;
  render();
  persist();
  status.textContent = 'Sample items restored.';
  rows.querySelector('input').focus();
});

for (const button of document.querySelectorAll('[data-cart-target]')) {
  const tab = document.querySelector(button.dataset.cartTarget);
  button.addEventListener('click', () => {
    Tab.getOrCreateInstance(tab).show();
    tab.focus({ preventScroll: true });
    tab.scrollIntoView({ block: 'center', inline: 'nearest' });
  });
}

function clearCheckout() {
  for (const field of document.querySelectorAll('#step2 input, #step2 select, #step3 input, #step3 select')) {
    field.value = '';
  }
}
document.querySelector('#step4-tab').addEventListener('shown.bs.tab', clearCheckout);
window.addEventListener('pagehide', clearCheckout);
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  cart = readCart();
  removed = null;
  undo.hidden = true;
  status.textContent = '';
  render();
  if (!totals(cart).count) Tab.getOrCreateInstance(document.querySelector('#step1-tab')).show();
});
render();
