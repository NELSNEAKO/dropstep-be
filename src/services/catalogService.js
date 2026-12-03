import { prisma } from '../config/db.js';
import { escapeRegex } from '../utils/slug.js';
import { HttpError } from '../utils/errors.js';
import { fromRaw, oid } from '../utils/mongo.js';
import { deleteImageFiles } from './imageService.js';

const SORTS = {
  newest: { updatedAt: -1, _id: -1 },
  name: { name: 1, _id: 1 },
  price_asc: { effectivePrice: 1, _id: 1 },
  price_desc: { effectivePrice: -1, _id: 1 },
  stock: { totalStock: 1, _id: 1 }
};

const CATEGORY_FIELDS = { id: true, name: true, slug: true, sortOrder: true };
const BRAND_FIELDS = { id: true, name: true, slug: true };

/**
 * Filtered, sorted, paged product list. Uses one aggregation (case-insensitive sort, search
 * across brand names, sort by effective price and total stock), which Prisma's query API
 * can't express, so it runs through aggregateRaw.
 */
export async function queryProducts({
  status,
  categoryId,
  brandId,
  sale,
  best,
  fresh,
  stock,
  search,
  sort = 'newest',
  page = 1,
  perPage = 24
}) {
  const match = {};
  if (status) match.status = status;
  if (categoryId) match.categories = oid(categoryId);
  if (brandId) match.brand = oid(brandId);
  if (sale) match.salePrice = { $type: 'number' };
  if (best) match.isBestSeller = true;
  if (fresh) match.isNewArrival = true;

  const pipeline = [
    { $match: match },
    { $lookup: { from: 'brands', localField: 'brand', foreignField: '_id', as: 'brandDoc' } },
    { $unwind: { path: '$brandDoc', preserveNullAndEmptyArrays: true } },
    { $lookup: { from: 'categories', localField: 'categories', foreignField: '_id', as: 'categoryDocs' } },
    {
      $addFields: {
        totalStock: { $sum: '$sizes.stock' },
        effectivePrice: { $ifNull: ['$salePrice', '$price'] }
      }
    }
  ];

  const after = {};
  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    after.$or = [{ name: regex }, { 'brandDoc.name': regex }];
  }
  if (stock === 'in') after.totalStock = { $gt: 0 };
  if (stock === 'out') after.totalStock = { $lte: 0 };
  if (Object.keys(after).length) pipeline.push({ $match: after });

  pipeline.push({
    $facet: {
      rows: [
        { $sort: SORTS[sort] || SORTS.newest },
        { $skip: (page - 1) * perPage },
        { $limit: perPage }
      ],
      meta: [{ $count: 'total' }]
    }
  });

  const raw = await prisma.product.aggregateRaw({
    pipeline,
    options: { collation: { locale: 'en', strength: 2 } }
  });
  const result = fromRaw(raw)[0];
  const total = result?.meta?.[0]?.total || 0;
  const data = (result?.rows || []).map(shapeAggregate);
  return { data, total };
}

function shapeAggregate(doc) {
  const { brandDoc, categoryDocs, ...rest } = doc;
  return {
    ...rest,
    brand: brandDoc ? { id: brandDoc.id, name: brandDoc.name, slug: brandDoc.slug } : null,
    categories: (categoryDocs || []).map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      sortOrder: c.sortOrder
    }))
  };
}

/** Attach `categories` (full rows) to Prisma product rows, which only hold categoryIds. */
export async function withCategories(products) {
  const list = Array.isArray(products) ? products : [products];
  const ids = [...new Set(list.flatMap((p) => p?.categoryIds || []))];
  const rows = ids.length
    ? await prisma.category.findMany({ where: { id: { in: ids } }, select: CATEGORY_FIELDS })
    : [];
  const byId = new Map(rows.map((c) => [c.id, c]));
  for (const p of list) {
    if (p) p.categories = (p.categoryIds || []).map((id) => byId.get(id)).filter(Boolean);
  }
  return products;
}

export async function findPublishedBySlug(slug) {
  const product = await prisma.product.findFirst({
    where: { slug, status: 'published' },
    include: { brand: { select: BRAND_FIELDS } }
  });
  return product && withCategories(product);
}

export async function findAnyById(id) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: { brand: { select: BRAND_FIELDS } }
  });
  return product && withCategories(product);
}

export async function requireBrand(id) {
  const brand = await prisma.brand.findUnique({ where: { id } });
  if (!brand) throw new HttpError(400, 'Validation failed', { brandId: 'Choose a brand' });
  return brand;
}

export async function requireCategories(ids) {
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  const categories = await prisma.category.findMany({ where: { id: { in: unique } } });
  if (categories.length !== unique.length) {
    throw new HttpError(400, 'Validation failed', { categoryIds: 'One or more categories do not exist' });
  }
  return categories;
}

/** The product fields an admin can set, as Prisma data. */
export function productData(body, brand) {
  return {
    brandId: brand.id,
    brandName: brand.name,
    name: body.name,
    slug: body.slug,
    description: body.description,
    price: body.price,
    salePrice: body.salePrice,
    colorName: body.colorName,
    colorHex: body.colorHex,
    categoryIds: [...new Set(body.categoryIds)],
    sizes: body.sizes.map((s) => ({ size: s.size, stock: s.stock })),
    status: body.status,
    isBestSeller: body.isBestSeller,
    isNewArrival: body.isNewArrival,
    metaTitle: body.metaTitle,
    metaDescription: body.metaDescription
  };
}

export async function assertSlugAvailable(slug, excludeId) {
  const taken = await prisma.product.findFirst({
    where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true }
  });
  if (taken) throw new HttpError(409, 'Validation failed', { slug: 'Slug is already used' });
}

/** Apply alt text, order and primary flag from the editor. Returns the new image list. */
export function syncImageMeta(currentImages, incoming) {
  const current = currentImages || [];
  return incoming.map((item) => {
    const img = current.find((row) => row.id === item.id);
    if (!img) throw new HttpError(400, 'Validation failed', { images: 'Unknown image' });
    return { ...img, alt: item.alt, sortOrder: item.sortOrder, isPrimary: item.isPrimary };
  });
}

export async function removeProduct(product) {
  const images = [...(product.images || [])];
  await prisma.product.delete({ where: { id: product.id } });
  await Promise.all(images.map((img) => deleteImageFiles(img)));
}
