import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults, readCart, saveCart, totals, validQty } from '../nalika/js/demo-cart.mjs';

test('totals use integer cents and distinguish finishes', () => {
  assert.deepEqual(totals(defaults()), { count: 9, amount: 14000 });
  assert.deepEqual(totals({ graphite: 2, navy: 1 }), { count: 3, amount: 45000 });
  assert.deepEqual(totals({}), { count: 0, amount: 0 });
  for (const bad of [0, -1, 100, '4', 1.5, Infinity, NaN]) assert.equal(validQty(bad), false);
});

test('reject unknown or malformed session data and remember an empty cart', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  let data;
  try {
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: { getItem: () => data, setItem: (key, value) => { data = value; } },
    });
    for (data of ['{', '[]', '{"unknown":1}', '{"constructor":2}', '{"navy":"1"}', '{"sand":100}']) {
      assert.deepEqual(readCart(), defaults());
    }
    assert.equal(saveCart({}), true);
    assert.deepEqual(readCart(), {});
    assert.equal(saveCart({ sand: 2 }), true);
    assert.deepEqual(readCart(), { sand: 2 });
    Object.defineProperty(globalThis, 'sessionStorage', { get() { throw new Error('Unavailable'); } });
    assert.equal(saveCart({}), false);
    assert.deepEqual(readCart(), defaults());
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else delete globalThis.sessionStorage;
  }
});
