import crypto from 'crypto';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';
import { calcShipping, mergeLines } from '../utils/cart.js';
import { fromRaw, isDuplicate, oid } from '../utils/mongo.js';

const toCents = (n) => Math.round(Number(n) * 100);
const fromCents = (c) => c / 100;

export function shippingFor(subtotal) {
  return calcShipping(subtotal, env.shippingFee, env.freeShippingOver);
}

export function storeConfig() {
  return {
    storeName: env.storeName,
    currency: env.currency,
    shippingFee: env.shippingFee,
    freeShippingOver: env.freeShippingOver,
    paymentMethods: [{ id: 'cod', label: 'Cash on delivery' }]
  };
}

function primaryImage(product) {
  const ordered = [...(product.images || [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const img = ordered.find((i) => i.isPrimary) || ordered[0];
  return img?.thumbUrl || img?.url || null;
}

/** Build priced order lines from the database. Never trusts client prices. */
export async function priceLines(lines) {
  const ids = [...new Set(lines.map((l) => l.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, status: 'published' },
    include: { brand: { select: { name: true } } }
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  const problems = [];
  const priced = [];
  let subtotalCents = 0;

  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product) {
      problems.push({ productId: line.productId, size: line.size, reason: 'unavailable', available: 0 });
      continue;
    }
    const row = product.sizes.find((s) => s.size === line.size);
    const available = row?.stock || 0;
    if (available < line.qty) {
      problems.push({
        productId: line.productId,
        size: line.size,
        name: product.name,
        reason: available > 0 ? 'low_stock' : 'sold_out',
        available
      });
      continue;
    }
    const unitCents = toCents(product.salePrice ?? product.price);
    const lineCents = unitCents * line.qty;
    subtotalCents += lineCents;
    priced.push({
      product: product.id,
      name: product.name,
      brand: product.brand?.name || '',
      slug: product.slug,
      size: line.size,
      qty: line.qty,
      unitPrice: fromCents(unitCents),
      lineTotal: fromCents(lineCents),
      image: primaryImage(product),
      colorHex: product.colorHex
    });
  }

  const subtotal = fromCents(subtotalCents);
  const shippingFee = shippingFor(subtotal);
  const total = fromCents(subtotalCents + toCents(shippingFee));
  return { priced, problems, subtotal, shippingFee, total };
}

/**
 * Change one size's stock in a single atomic MongoDB update. Prisma can't target one element
 * of an embedded list, so this uses a raw update with the positional $ operator.
 * Returns true when a document was changed (i.e. the filter matched).
 */
async function incStock(item, delta, filter = {}) {
  const sizeMatch = { size: item.size, ...(delta < 0 ? { stock: { $gte: -delta } } : {}) };
  const result = await prisma.$runCommandRaw({
    update: 'products',
    updates: [
      {
        q: { _id: oid(item.product), sizes: { $elemMatch: sizeMatch }, ...filter },
        u: { $inc: { 'sizes.$.stock': delta }, $currentDate: { updatedAt: true } }
      }
    ]
  });
  return fromRaw(result).nModified === 1;
}

async function releaseStock(items) {
  await Promise.all(
    items.map((item) =>
      incStock(item, item.qty).catch((err) => console.error('stock release failed', err))
    )
  );
}

/** Atomically take stock for every line, or none of them. */
async function reserveStock(items) {
  const taken = [];
  for (const item of items) {
    const ok = await incStock(item, -item.qty, { status: 'published' });
    if (!ok) {
      await releaseStock(taken);
      throw new HttpError(409, 'Some items just sold out. Please review your cart.', undefined, {
        code: 'stock_changed',
        items: [{ productId: String(item.product), size: item.size, name: item.name, reason: 'sold_out' }]
      });
    }
    taken.push(item);
  }
}

function newOrderNumber() {
  const d = new Date();
  const ymd = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(5);
  let tail = '';
  for (const b of bytes) tail += alphabet[b % alphabet.length];
  return `DS-${ymd}-${tail}`;
}

export async function placeOrder(body) {
  if (body.idempotencyKey) {
    const existing = await prisma.order.findFirst({ where: { idempotencyKey: body.idempotencyKey } });
    if (existing) return { order: existing, replay: true };
  }

  const lines = mergeLines(body.items);
  const { priced, problems, subtotal, shippingFee, total } = await priceLines(lines);
  if (problems.length) {
    throw new HttpError(409, 'Some items in your cart changed. Please review it.', undefined, {
      code: 'cart_changed',
      items: problems
    });
  }
  if (body.expectedTotal != null && Math.abs(toCents(body.expectedTotal) - toCents(total)) > 0) {
    throw new HttpError(409, 'Prices changed since you opened your cart. Please review the new total.', undefined, {
      code: 'price_changed',
      total
    });
  }

  await reserveStock(priced);

  const doc = {
    idempotencyKey: body.idempotencyKey,
    customer: body.customer,
    shipping: body.shipping,
    items: priced,
    currency: env.currency,
    subtotal,
    shippingFee,
    total,
    paymentMethod: body.paymentMethod,
    paymentStatus: 'unpaid',
    status: 'pending',
    history: [{ status: 'pending', note: 'Order placed', by: 'customer', at: new Date() }]
  };

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const order = await prisma.order.create({ data: { ...doc, orderNumber: newOrderNumber() } });
      return { order, replay: false };
    } catch (err) {
      if (isDuplicate(err, 'orderNumber')) continue;
      await releaseStock(priced);
      if (isDuplicate(err, 'idempotencyKey')) {
        const existing = await prisma.order.findFirst({ where: { idempotencyKey: body.idempotencyKey } });
        if (existing) return { order: existing, replay: true };
      }
      throw err;
    }
  }
  await releaseStock(priced);
  throw new HttpError(500, 'Could not create the order. Please try again.');
}

/** Apply an admin's status / payment / note change. Returns the updated order. */
export async function changeOrder(order, { status, paymentStatus, note }, by) {
  const data = {};
  const events = [];
  const at = new Date();
  let current = order.status;
  if (status && status !== order.status) {
    if (order.status === 'cancelled') {
      throw new HttpError(400, 'Cancelled orders cannot be reopened. Ask the customer to order again.');
    }
    if (status === 'cancelled') {
      // Flip the flag first so two cancels at once can't put the stock back twice.
      const claimed = await prisma.order.updateMany({
        where: { id: order.id, stockRestored: false },
        data: { stockRestored: true }
      });
      if (claimed.count === 1) await releaseStock(order.items);
    }
    data.status = status;
    current = status;
    events.push({ status, note: note || '', by, at });
  } else if (note) {
    events.push({ status: current, note, by, at });
  }
  if (paymentStatus && paymentStatus !== order.paymentStatus) {
    data.paymentStatus = paymentStatus;
    events.push({ status: current, note: `Payment marked ${paymentStatus}`, by, at });
  }
  if (events.length) data.history = { push: events };
  if (!Object.keys(data).length) return order;
  return prisma.order.update({ where: { id: order.id }, data });
}

export function presentOrder(order) {
  return {
    id: String(order.id),
    orderNumber: order.orderNumber,
    customer: {
      name: order.customer.name,
      email: order.customer.email,
      phone: order.customer.phone
    },
    shipping: {
      line1: order.shipping.line1,
      line2: order.shipping.line2 || '',
      city: order.shipping.city,
      region: order.shipping.region || '',
      postalCode: order.shipping.postalCode || '',
      country: order.shipping.country,
      notes: order.shipping.notes || ''
    },
    items: order.items.map((i) => ({
      productId: String(i.product),
      name: i.name,
      brand: i.brand,
      slug: i.slug,
      size: i.size,
      qty: i.qty,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
      image: i.image,
      colorHex: i.colorHex
    })),
    currency: order.currency,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    status: order.status,
    history: (order.history || []).map((h) => ({ status: h.status, note: h.note, at: h.at, by: h.by })),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt
  };
}

/** What a shopper sees right after checkout: no internal history. */
export function presentReceipt(order) {
  const full = presentOrder(order);
  delete full.history;
  delete full.id;
  return full;
}
