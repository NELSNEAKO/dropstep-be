// Products come in as Prisma rows or aggregateRaw rows converted by fromRaw(): both use `id`,
// `brand` as {id, name, slug} and `categories` as [{id, name, slug, sortOrder}].

function brandName(brand) {
  if (!brand) return '';
  if (typeof brand === 'string') return brand;
  return brand.name || '';
}

export function publicProduct(doc) {
  const sizes = (doc.sizes || []).map((s) => ({
    size: s.size,
    stock: s.stock,
    inStock: s.stock > 0
  }));
  const images = [...(doc.images || [])]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((img) => ({
      url: img.url,
      thumbUrl: img.thumbUrl,
      alt: img.alt || '',
      isPrimary: !!img.isPrimary
    }));
  return {
    id: String(doc.id),
    slug: doc.slug,
    brand: brandName(doc.brand),
    name: doc.name,
    price: doc.price,
    salePrice: doc.salePrice ?? null,
    colorHex: doc.colorHex,
    categories: (doc.categories || []).map((c) => (typeof c === 'string' ? c : c.slug)).filter(Boolean),
    sizes,
    images,
    isBestSeller: !!doc.isBestSeller,
    isNewArrival: !!doc.isNewArrival,
    inStock: sizes.some((s) => s.inStock)
  };
}

export function publicProductDetail(doc) {
  return { ...publicProduct(doc), description: doc.description || '' };
}

export function adminImage(img) {
  return {
    id: String(img.id),
    url: img.url,
    thumbUrl: img.thumbUrl,
    alt: img.alt || '',
    sortOrder: img.sortOrder,
    isPrimary: !!img.isPrimary
  };
}

export function adminProduct(doc) {
  const brand = doc.brand && doc.brand.id ? doc.brand : null;
  const categories = (doc.categories || []).map((c) => ({ id: String(c.id), name: c.name, slug: c.slug }));
  const sizes = (doc.sizes || []).map((s) => ({ size: s.size, stock: s.stock }));
  return {
    id: String(doc.id),
    brand: brand ? { id: String(brand.id), name: brand.name, slug: brand.slug } : null,
    name: doc.name,
    slug: doc.slug,
    description: doc.description || '',
    price: doc.price,
    salePrice: doc.salePrice ?? null,
    colorName: doc.colorName || '',
    colorHex: doc.colorHex,
    categories,
    sizes,
    images: [...(doc.images || [])].sort((a, b) => a.sortOrder - b.sortOrder).map(adminImage),
    status: doc.status,
    isBestSeller: !!doc.isBestSeller,
    isNewArrival: !!doc.isNewArrival,
    metaTitle: doc.metaTitle || '',
    metaDescription: doc.metaDescription || '',
    totalStock: sizes.reduce((sum, s) => sum + s.stock, 0),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

export function pageResult(data, total, page, perPage) {
  return {
    data,
    page,
    perPage,
    total,
    pages: Math.max(1, Math.ceil(total / perPage))
  };
}
