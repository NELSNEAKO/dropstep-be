import { prisma } from '../config/db.js';
import { sortedBrands } from './brandController.js';
import { sortedCategories } from './categoryController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/errors.js';
import { pageResult, publicProduct, publicProductDetail } from '../utils/serialize.js';
import { findPublishedBySlug, queryProducts } from '../services/catalogService.js';

function cache(res) {
  res.set('Cache-Control', 'public, max-age=30');
}

export const listProducts = asyncHandler(async (req, res) => {
  const q = req.valid.query;
  let categoryId;
  if (q.category) {
    const category = await prisma.category.findFirst({ where: { slug: q.category }, select: { id: true } });
    if (!category) {
      cache(res);
      return res.json(pageResult([], 0, q.page, q.per_page));
    }
    categoryId = category.id;
  }
  let brandId;
  if (q.brand) {
    const brand = await prisma.brand.findFirst({ where: { slug: q.brand }, select: { id: true } });
    if (!brand) {
      cache(res);
      return res.json(pageResult([], 0, q.page, q.per_page));
    }
    brandId = brand.id;
  }
  const { data, total } = await queryProducts({
    status: 'published',
    categoryId,
    brandId,
    sale: q.sale === '1',
    best: q.best === '1',
    fresh: q.new === '1',
    search: q.q,
    sort: q.sort,
    page: q.page,
    perPage: q.per_page
  });
  cache(res);
  res.json(pageResult(data.map(publicProduct), total, q.page, q.per_page));
});

export const getProduct = asyncHandler(async (req, res) => {
  const doc = await findPublishedBySlug(req.valid.params.slug);
  if (!doc) throw new HttpError(404, 'Product not found');
  cache(res);
  res.json({ data: publicProductDetail(doc) });
});

export const validateCart = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const items = [];
  for (const line of req.valid.body.items) {
    const product = await prisma.product.findFirst({
      where: { id: line.productId, status: 'published' },
      include: { brand: { select: { name: true } } }
    });
    if (!product) {
      items.push({
        productId: line.productId,
        size: line.size,
        qty: 0,
        available: false,
        reason: 'unavailable'
      });
      continue;
    }
    const size = product.sizes.find((row) => row.size === line.size);
    const ordered = [...product.images].sort((a, b) => a.sortOrder - b.sortOrder);
    const image = ordered.find((img) => img.isPrimary) || ordered[0];
    const payload = {
      productId: product.id,
      size: line.size,
      name: product.name,
      brand: product.brand?.name || '',
      price: product.price,
      salePrice: product.salePrice ?? null,
      unitPrice: product.salePrice ?? product.price,
      colorHex: product.colorHex,
      image: image?.thumbUrl || image?.url || null,
      stock: size?.stock || 0
    };
    if (!size || size.stock < 1) {
      items.push({ ...payload, qty: 0, available: false, reason: 'sold_out' });
      continue;
    }
    const qty = Math.min(line.qty, size.stock);
    items.push({ ...payload, qty, available: true, qtyAdjusted: qty !== line.qty });
  }
  res.json({ data: { items } });
});

export const listCategories = asyncHandler(async (_req, res) => {
  const docs = await sortedCategories();
  cache(res);
  res.json({
    data: docs.map((doc) => ({
      id: doc.id,
      name: doc.name,
      slug: doc.slug,
      sortOrder: doc.sortOrder
    }))
  });
});

export const listBrands = asyncHandler(async (_req, res) => {
  const docs = await sortedBrands();
  cache(res);
  res.json({
    data: docs.map((doc) => ({ id: doc.id, name: doc.name, slug: doc.slug }))
  });
});

export const health = asyncHandler(async (_req, res) => {
  res.json({ data: { ok: true } });
});
