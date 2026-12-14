// Prices are integer cents. Only recognized item IDs and quantities may leave this module.
export const products = {
  graphite: ['Premium Wireless Headphones', 15000, 'headphones', 'Graphite'],
  sand: ['Premium Wireless Headphones', 15000, 'headphones', 'Sand'],
  navy: ['Premium Wireless Headphones', 15000, 'headphones', 'Navy'],
  headphones: ['Wireless Headphones', 1800, 'headphones', 'Bluetooth 5.0'],
  watch: ['Smart Watch Pro', 1700, 'smartwatch', 'GPS · 42 mm'],
  stand: ['Adjustable Laptop Stand', 1500, 'laptop', 'Aluminum'],
  hub: ['USB-C Multiport Hub', 1200, 'usb-drive', '7 ports'],
  keys: ['Mechanical Keyboard', 1800, 'keyboard', 'Wireless'],
};

const key = 'nalika.demo-cart.v1';
export const defaults = () => ({ headphones: 2, watch: 1, stand: 3, hub: 2, keys: 1 });
export const validQty = (n) => Number.isInteger(n) && n > 0 && n <= 99;
export const money = (cents) => (cents / 100).toLocaleString(globalThis.NalikaLocale?.locale || 'en-US', { style: 'currency', currency: 'USD', currencyDisplay:globalThis.NalikaLocale?.lang==='ar'?'code':'symbol' });

export function totals(cart) {
  let count = 0;
  let amount = 0;
  for (const [id, qty] of Object.entries(cart)) {
    count += qty;
    amount += qty * products[id][1];
  }
  return { count, amount };
}

export function readCart() {
  try {
    const data = JSON.parse(sessionStorage.getItem(key));
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const pairs = Object.entries(data);
      if (pairs.every(([id, n]) => Object.hasOwn(products, id) && validQty(n))) {
        return Object.fromEntries(pairs);
      }
    }
  } catch { /* Corrupt or unavailable storage. Start with the sample cart. */ }
  return defaults();
}

export function saveCart(cart) {
  try {
    sessionStorage.setItem(key, JSON.stringify(cart));
    return true;
  } catch {
    return false;
  }
}
