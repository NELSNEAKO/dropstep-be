const sizes = [
  { size: '7', stock: 6 },
  { size: '8', stock: 8 },
  { size: '9', stock: 10 },
  { size: '10', stock: 8 },
  { size: '11', stock: 4 }
];

export const sampleCategories = [
  { name: 'Men’s Shoes', slug: 'men', sortOrder: 1 },
  { name: 'Women’s Shoes', slug: 'women', sortOrder: 2 },
  { name: 'Running Shoes', slug: 'running', sortOrder: 3 },
  { name: 'Lifestyle Sneakers', slug: 'lifestyle', sortOrder: 4 },
  { name: 'Basketball Shoes', slug: 'basketball', sortOrder: 5 },
  { name: 'Casual Shoes', slug: 'casual', sortOrder: 6 }
];

export const sampleBrands = [
  { name: 'Northline', slug: 'northline' },
  { name: 'Kestrel', slug: 'kestrel' },
  { name: 'Atlas', slug: 'atlas' }
];

function sample(partial) {
  return {
    description: `Sample product for the Drop Step demo catalog (${partial.name}). Prices and stock are sample data. Replace this with your real catalog.`,
    colorName: partial.colorName,
    sizes,
    status: 'published',
    metaTitle: partial.name,
    metaDescription: `Sample listing for ${partial.name}.`,
    ...partial
  };
}

export const sampleProducts = [
  sample({
    brand: 'northline',
    name: 'Apex Runner 2',
    slug: 'apex-runner-2',
    price: 129,
    salePrice: null,
    colorName: 'Ember',
    colorHex: '#e4572e',
    categories: ['men', 'running'],
    isBestSeller: true,
    isNewArrival: false
  }),
  sample({
    brand: 'kestrel',
    name: 'Court Vision Hi',
    slug: 'court-vision-hi',
    price: 179,
    salePrice: 149,
    colorName: 'Cobalt',
    colorHex: '#2a6df4',
    categories: ['men', 'basketball'],
    isBestSeller: true,
    isNewArrival: false
  }),
  sample({
    brand: 'atlas',
    name: 'Loft Low Canvas',
    slug: 'loft-low-canvas',
    price: 89,
    salePrice: null,
    colorName: 'Olive',
    colorHex: '#7c8b3a',
    categories: ['women', 'lifestyle', 'casual'],
    isBestSeller: true,
    isNewArrival: false
  }),
  sample({
    brand: 'northline',
    name: 'Cloudstep W',
    slug: 'cloudstep-w',
    price: 119,
    salePrice: null,
    colorName: 'Blush',
    colorHex: '#d98cb3',
    categories: ['women', 'running'],
    isBestSeller: true,
    isNewArrival: false
  }),
  sample({
    brand: 'kestrel',
    name: 'Drift 90',
    slug: 'drift-90',
    price: 139,
    salePrice: null,
    colorName: 'Black',
    colorHex: '#111111',
    categories: ['men', 'lifestyle'],
    isBestSeller: false,
    isNewArrival: true
  }),
  sample({
    brand: 'atlas',
    name: 'Metro Slip-On',
    slug: 'metro-slip-on',
    price: 99,
    salePrice: 79,
    colorName: 'Taupe',
    colorHex: '#8a6a4f',
    categories: ['women', 'casual'],
    isBestSeller: false,
    isNewArrival: true
  }),
  sample({
    brand: 'northline',
    name: 'Pivot Pro',
    slug: 'pivot-pro',
    price: 159,
    salePrice: null,
    colorName: 'Gold',
    colorHex: '#f2b705',
    categories: ['men', 'basketball'],
    isBestSeller: false,
    isNewArrival: true
  }),
  sample({
    brand: 'kestrel',
    name: 'Tempo Lite W',
    slug: 'tempo-lite-w',
    price: 109,
    salePrice: null,
    colorName: 'Teal',
    colorHex: '#35a7a0',
    categories: ['women', 'running'],
    isBestSeller: false,
    isNewArrival: true
  })
];
