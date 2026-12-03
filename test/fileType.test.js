import test from 'node:test';
import assert from 'node:assert/strict';
import { detectImageType } from '../src/utils/fileType.js';
import { slugify } from '../src/utils/slug.js';
import { productBody } from '../src/validation/schemas.js';

test('detects jpeg, png and webp magic bytes', () => {
  assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0x00])), 'jpeg');
  assert.equal(
    detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'png'
  );
  const webp = Buffer.alloc(12);
  webp.write('RIFF', 0, 'ascii');
  webp.write('WEBP', 8, 'ascii');
  assert.equal(detectImageType(webp), 'webp');
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(detectImageType(Buffer.from('MZ')), null);
});

test('slugify keeps a url-safe slug', () => {
  assert.equal(slugify('Tempo Lite W'), 'tempo-lite-w');
  assert.equal(slugify('  Court Vision Hi!! '), 'court-vision-hi');
});

test('sale price must be lower than price', () => {
  const base = {
    name: 'Apex Runner 2',
    slug: 'apex-runner-2',
    brandId: '507f1f77bcf86cd799439011',
    categoryIds: [],
    price: 100,
    salePrice: 100,
    colorHex: '#111111',
    sizes: [{ size: '9', stock: 1 }],
    status: 'draft'
  };
  const blocked = productBody.safeParse(base);
  assert.equal(blocked.success, false);
  const ok = productBody.safeParse({ ...base, salePrice: 80 });
  assert.equal(ok.success, true);
  const cleared = productBody.safeParse({ ...base, salePrice: '' });
  assert.equal(cleared.success, true);
  assert.equal(cleared.data.salePrice, null);
});
