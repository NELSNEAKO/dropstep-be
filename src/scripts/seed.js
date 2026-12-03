import { connectDb, disconnectDb, prisma } from '../config/db.js';
import { sampleBrands, sampleCategories, sampleProducts } from './sampleCatalog.js';

await connectDb();

const brands = new Map();
for (const item of sampleBrands) {
  const doc =
    (await prisma.brand.findFirst({ where: { slug: item.slug } })) ||
    (await prisma.brand.create({ data: item }));
  brands.set(item.slug, doc);
}

const categories = new Map();
for (const item of sampleCategories) {
  const doc =
    (await prisma.category.findFirst({ where: { slug: item.slug } })) ||
    (await prisma.category.create({ data: item }));
  categories.set(item.slug, doc);
}

let created = 0;
for (const item of sampleProducts) {
  const exists = await prisma.product.findFirst({ where: { slug: item.slug }, select: { id: true } });
  if (exists) continue;
  const brand = brands.get(item.brand);
  await prisma.product.create({
    data: {
      brandId: brand.id,
      brandName: brand.name,
      name: item.name,
      slug: item.slug,
      description: item.description,
      price: item.price,
      salePrice: item.salePrice,
      colorName: item.colorName,
      colorHex: item.colorHex,
      categoryIds: item.categories.map((slug) => categories.get(slug).id),
      sizes: item.sizes,
      images: [],
      status: item.status,
      isBestSeller: item.isBestSeller,
      isNewArrival: item.isNewArrival,
      metaTitle: item.metaTitle,
      metaDescription: item.metaDescription
    }
  });
  created += 1;
}

console.log(`Seed finished. New products inserted: ${created}. Existing slugs were left unchanged.`);
await disconnectDb();
