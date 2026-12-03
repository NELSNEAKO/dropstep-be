import test from 'node:test';
import assert from 'node:assert/strict';
import { calcShipping, mergeLines } from '../src/utils/cart.js';

test('mergeLines combines the same product and size and caps qty at 10', () => {
  const merged = mergeLines([
    { productId: 'a', size: '9', qty: 2 },
    { productId: 'a', size: '9', qty: 9 },
    { productId: 'a', size: '10', qty: 1 }
  ]);
  assert.deepEqual(merged, [
    { productId: 'a', size: '9', qty: 10 },
    { productId: 'a', size: '10', qty: 1 }
  ]);
});

test('calcShipping charges the flat fee below the free threshold', () => {
  assert.equal(calcShipping(0, 8, 150), 0);
  assert.equal(calcShipping(149.99, 8, 150), 8);
  assert.equal(calcShipping(150, 8, 150), 0);
  assert.equal(calcShipping(500, 8, 0), 8);
});
