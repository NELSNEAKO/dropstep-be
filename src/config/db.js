import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

export const prisma = new PrismaClient({
  datasources: { db: { url: env.mongoUri } }
});

// Prisma can't declare a sparse unique index (needed so many orders can have no
// idempotencyKey), so every index is created here. createIndexes is a no-op for indexes that
// already exist with the same name and keys. Names match the ones already in the database.
const INDEXES = {
  admins: [{ key: { email: 1 }, name: 'email_1', unique: true }],
  brands: [{ key: { slug: 1 }, name: 'slug_1', unique: true }],
  categories: [
    { key: { slug: 1 }, name: 'slug_1', unique: true },
    { key: { sortOrder: 1, name: 1 }, name: 'sortOrder_1_name_1' }
  ],
  products: [
    { key: { slug: 1 }, name: 'slug_1', unique: true },
    { key: { status: 1 }, name: 'status_1' },
    { key: { categories: 1 }, name: 'categories_1' },
    { key: { brand: 1 }, name: 'brand_1' }
  ],
  orders: [
    { key: { orderNumber: 1 }, name: 'orderNumber_1', unique: true },
    { key: { idempotencyKey: 1 }, name: 'idempotencyKey_1', unique: true, sparse: true },
    { key: { status: 1, createdAt: -1 }, name: 'status_1_createdAt_-1' },
    { key: { createdAt: -1 }, name: 'createdAt_-1' },
    { key: { 'customer.email': 1 }, name: 'customer.email_1' }
  ]
};

export async function ensureIndexes() {
  for (const [collection, indexes] of Object.entries(INDEXES)) {
    await prisma.$runCommandRaw({ createIndexes: collection, indexes });
  }
}

export async function connectDb() {
  await prisma.$connect();
  await ensureIndexes();
}

export async function disconnectDb() {
  await prisma.$disconnect();
}
