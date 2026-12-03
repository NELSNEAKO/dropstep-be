import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/errors.js';
import { adminProduct, pageResult } from '../utils/serialize.js';
import {
  assertSlugAvailable,
  findAnyById,
  productData,
  queryProducts,
  removeProduct,
  requireBrand,
  requireCategories,
  syncImageMeta
} from '../services/catalogService.js';
import {
  deleteImageFiles,
  deleteUpload,
  imageRecord,
  processUpload,
  writeProcessed
} from '../services/imageService.js';

async function load(id) {
  const product = await findAnyById(id);
  if (!product) throw new HttpError(404, 'Product not found');
  return product;
}

/** Create (existing = null) or update a product from the editor form. */
async function saveFromBody(existing, body) {
  await assertSlugAvailable(body.slug, existing?.id);
  const brand = await requireBrand(body.brandId);
  await requireCategories(body.categoryIds);
  const data = productData(body, brand);
  let removed = [];
  if (existing && body.images) {
    const keep = new Set(body.images.map((img) => img.id));
    removed = (existing.images || []).filter((img) => !keep.has(img.id));
    data.images = syncImageMeta(existing.images, body.images);
  }
  const saved = existing
    ? await prisma.product.update({ where: { id: existing.id }, data })
    : await prisma.product.create({ data: { ...data, images: [] } });
  await Promise.all(removed.map((img) => deleteImageFiles(img)));
  return load(saved.id);
}

export const listProducts = asyncHandler(async (req, res) => {
  const q = req.valid.query;
  const { data, total } = await queryProducts({
    status: q.status,
    categoryId: q.category || undefined,
    brandId: q.brand || undefined,
    stock: q.stock,
    search: q.q,
    sort: q.sort,
    page: q.page,
    perPage: q.per_page
  });
  res.set('Cache-Control', 'no-store');
  res.json(pageResult(data.map(adminProduct), total, q.page, q.per_page));
});

export const getProduct = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ data: adminProduct(await load(req.valid.params.id)) });
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await saveFromBody(null, req.valid.body);
  res.status(201).json({ data: adminProduct(product) });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const existing = await load(req.valid.params.id);
  const product = await saveFromBody(existing, req.valid.body);
  res.json({ data: adminProduct(product) });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  await removeProduct(await load(req.valid.params.id));
  res.json({ data: { ok: true } });
});

export const slugCheck = asyncHandler(async (req, res) => {
  const { slug, exclude } = req.valid.query;
  const taken = await prisma.product.findFirst({
    where: { slug, ...(exclude ? { id: { not: exclude } } : {}) },
    select: { id: true }
  });
  res.set('Cache-Control', 'no-store');
  res.json({ data: { available: !taken } });
});

export const bulkProducts = asyncHandler(async (req, res) => {
  const { ids, action } = req.valid.body;
  if (action === 'delete') {
    const products = await prisma.product.findMany({ where: { id: { in: ids } } });
    for (const product of products) await removeProduct(product);
    return res.json({ data: { ok: true, count: products.length } });
  }
  const update = {
    publish: { status: 'published' },
    unpublish: { status: 'draft' },
    archive: { status: 'archived' },
    best_on: { isBestSeller: true },
    best_off: { isBestSeller: false },
    new_on: { isNewArrival: true },
    new_off: { isNewArrival: false }
  }[action];
  const result = await prisma.product.updateMany({ where: { id: { in: ids } }, data: update });
  res.json({ data: { ok: true, count: result.count } });
});

export const uploadProductImages = asyncHandler(async (req, res) => {
  const product = await load(req.valid.params.id);
  const files = req.files || [];
  if (!files.length) {
    throw new HttpError(400, 'Validation failed', { images: 'Choose an image to upload' });
  }
  if (product.images.length + files.length > env.maxImages) {
    throw new HttpError(400, 'Validation failed', { images: `A product can have up to ${env.maxImages} images` });
  }
  const processed = [];
  for (let i = 0; i < files.length; i += 1) {
    processed.push(await processUpload(files[i].buffer, i));
  }
  await writeProcessed(processed);
  const start = product.images.length;
  const hasPrimary = product.images.some((img) => img.isPrimary);
  const added = processed.map((file, index) =>
    imageRecord(file, { sortOrder: start + index, isPrimary: !hasPrimary && index === 0 })
  );
  try {
    await prisma.product.update({ where: { id: product.id }, data: { images: { push: added } } });
  } catch (err) {
    await Promise.all(processed.flatMap((file) => [deleteUpload(file.filename), deleteUpload(file.thumbFilename)]));
    throw err;
  }
  res.status(201).json({ data: adminProduct(await load(product.id)) });
});

export const deleteProductImage = asyncHandler(async (req, res) => {
  const product = await load(req.valid.params.id);
  const image = product.images.find((img) => img.id === req.valid.params.imageId);
  if (!image) throw new HttpError(404, 'Image not found');
  const images = product.images.filter((img) => img.id !== image.id);
  if (images.length && !images.some((img) => img.isPrimary)) {
    const first = [...images].sort((a, b) => a.sortOrder - b.sortOrder)[0];
    first.isPrimary = true;
  }
  await prisma.product.update({ where: { id: product.id }, data: { images } });
  await deleteImageFiles(image);
  res.json({ data: adminProduct(await load(product.id)) });
});
