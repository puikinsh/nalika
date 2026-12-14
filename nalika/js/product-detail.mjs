import { money, products, readCart, saveCart, totals } from './demo-cart.mjs?v=4.0.0-alpha.20';

const form = document.querySelector('#product-options');
const message = document.querySelector('#added-message');
const count = document.querySelector('#cart-count');
const qty = form.elements.quantity;

function update() {
  const id = form.elements.finish.value;
  document.querySelector('#headset').dataset.finish = id;
  document.querySelector('#finish-name').textContent = products[id][3];
  document.querySelector('#product-price').textContent = money(products[id][1]);
  count.textContent = totals(readCart()).count;
  message.textContent = '';
}

form.addEventListener('input', update);
form.addEventListener('submit', (event) => {
  event.preventDefault();
  const id = form.elements.finish.value;
  const cart = readCart();
  const next = (cart[id] || 0) + qty.valueAsNumber;
  if (next > 99) {
    message.textContent = 'A finish can have up to 99 units in the cart. Reduce the quantity to add more.';
    qty.focus();
    return;
  }
  cart[id] = next;
  if (!saveCart(cart)) {
    message.textContent = 'Cart unavailable. Allow session storage in this tab to add items.';
    return;
  }
  const { count: items, amount } = totals(cart);
  count.textContent = items;
  message.textContent = `Added ${qty.value} × ${products[id][3]}. Cart total ${money(amount)}.`;
});
window.addEventListener('pageshow', update);
update();
form.querySelector('button[type=submit]').disabled = false;
