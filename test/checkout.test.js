import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutSchema } from '../src/validation/schemas.js';

const valid = {
  customer: { name: 'Juan Dela Cruz', email: 'JUAN@Example.com', phone: '+63 917 123 4567' },
  shipping: { line1: '123 Rizal St', city: 'Makati', country: 'Philippines' },
  items: [{ productId: '507f1f77bcf86cd799439011', size: '9', qty: 2 }],
  paymentMethod: 'cod'
};

test('checkout accepts a complete guest order and normalizes email', () => {
  const r = checkoutSchema.safeParse({ body: valid });
  assert.equal(r.success, true);
  assert.equal(r.data.body.customer.email, 'juan@example.com');
  assert.equal(r.data.body.shipping.line2, '');
});

test('checkout rejects empty carts, bad sizes and unknown payment methods', () => {
  assert.equal(checkoutSchema.safeParse({ body: { ...valid, items: [] } }).success, false);
  assert.equal(
    checkoutSchema.safeParse({ body: { ...valid, items: [{ ...valid.items[0], size: '20' }] } }).success,
    false
  );
  assert.equal(checkoutSchema.safeParse({ body: { ...valid, paymentMethod: 'card' } }).success, false);
  assert.equal(
    checkoutSchema.safeParse({ body: { ...valid, items: [{ ...valid.items[0], qty: 11 }] } }).success,
    false
  );
});
