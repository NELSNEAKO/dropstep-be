import { prisma } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';

function present(doc) {
  return { id: doc.id, name: doc.name, slug: doc.slug };
}

async function slugTaken(slug, excludeId) {
  const hit = await prisma.brand.findFirst({
    where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true }
  });
  return !!hit;
}

async function uniqueSlug(base, excludeId) {
  const root = slugify(base);
  if (!root) throw new HttpError(400, 'Validation failed', { name: 'Name is required' });
  let slug = root;
  let n = 2;
  while (await slugTaken(slug, excludeId)) slug = `${root}-${n++}`;
  return slug;
}

/** Brands sorted by name, ignoring case. */
export async function sortedBrands() {
  const docs = await prisma.brand.findMany();
  return docs.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

export const listBrands = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ data: (await sortedBrands()).map(present) });
});

export const createBrand = asyncHandler(async (req, res) => {
  const slug = req.valid.body.slug || (await uniqueSlug(req.valid.body.name));
  if (req.valid.body.slug && (await slugTaken(slug))) {
    throw new HttpError(409, 'Validation failed', { slug: 'Slug is already used' });
  }
  const doc = await prisma.brand.create({ data: { name: req.valid.body.name, slug } });
  res.status(201).json({ data: present(doc) });
});

export const updateBrand = asyncHandler(async (req, res) => {
  const existing = await prisma.brand.findUnique({ where: { id: req.valid.params.id } });
  if (!existing) throw new HttpError(404, 'Brand not found');
  const slug = req.valid.body.slug || (await uniqueSlug(req.valid.body.name, existing.id));
  if (await slugTaken(slug, existing.id)) {
    throw new HttpError(409, 'Validation failed', { slug: 'Slug is already used' });
  }
  const doc = await prisma.brand.update({
    where: { id: existing.id },
    data: { name: req.valid.body.name, slug }
  });
  await prisma.product.updateMany({ where: { brandId: doc.id }, data: { brandName: doc.name } });
  res.json({ data: present(doc) });
});

export const deleteBrand = asyncHandler(async (req, res) => {
  const doc = await prisma.brand.findUnique({ where: { id: req.valid.params.id } });
  if (!doc) throw new HttpError(404, 'Brand not found');
  const used = await prisma.product.findFirst({ where: { brandId: doc.id }, select: { id: true } });
  if (used) throw new HttpError(409, 'This brand is used by a product. Reassign those products first.');
  await prisma.brand.delete({ where: { id: doc.id } });
  res.json({ data: { ok: true } });
});
