import { prisma } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { fromRaw } from '../utils/mongo.js';

const aggregate = async (model, pipeline) => fromRaw(await prisma[model].aggregateRaw({ pipeline }));

export const dashboard = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const [counts] = await aggregate('product', [
    {
      $project: {
        status: 1,
        salePrice: 1,
        name: 1,
        slug: 1,
        updatedAt: 1,
        brand: 1,
        totalStock: { $sum: '$sizes.stock' }
      }
    },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        published: { $sum: { $cond: [{ $eq: ['$status', 'published'] }, 1, 0] } },
        draft: { $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] } },
        archived: { $sum: { $cond: [{ $eq: ['$status', 'archived'] }, 1, 0] } },
        outOfStock: {
          $sum: {
            $cond: [{ $and: [{ $ne: ['$status', 'archived'] }, { $lte: ['$totalStock', 0] }] }, 1, 0]
          }
        },
        onSale: {
          $sum: {
            $cond: [{ $and: [{ $ne: ['$status', 'archived'] }, { $gt: ['$salePrice', 0] }] }, 1, 0]
          }
        }
      }
    }
  ]);

  const recentDocs = await prisma.product.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 5,
    select: { id: true, name: true, slug: true, status: true, updatedAt: true, brand: { select: { name: true } } }
  });

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [orderStats] = await aggregate('order', [
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
        toShip: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] } },
        revenue30: {
          $sum: {
            $cond: [{ $and: [{ $ne: ['$status', 'cancelled'] }, { $gte: ['$createdAt', { $date: since.toISOString() }] }] }, '$total', 0]
          }
        },
        orders30: {
          $sum: {
            $cond: [{ $and: [{ $ne: ['$status', 'cancelled'] }, { $gte: ['$createdAt', { $date: since.toISOString() }] }] }, 1, 0]
          }
        }
      }
    }
  ]);
  const recentOrders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { id: true, orderNumber: true, customer: true, total: true, currency: true, status: true, createdAt: true }
  });
  const lowStock = await aggregate('product', [
    { $match: { status: { $ne: 'archived' } } },
    { $addFields: { totalStock: { $sum: '$sizes.stock' } } },
    { $match: { totalStock: { $gt: 0, $lte: 5 } } },
    { $sort: { totalStock: 1 } },
    { $limit: 5 },
    { $project: { name: 1, totalStock: 1 } }
  ]);

  const empty = { total: 0, published: 0, draft: 0, archived: 0, outOfStock: 0, onSale: 0 };
  const safeCounts = counts
    ? {
        total: counts.total,
        published: counts.published,
        draft: counts.draft,
        archived: counts.archived,
        outOfStock: counts.outOfStock,
        onSale: counts.onSale
      }
    : empty;
  res.json({
    data: {
      counts: safeCounts,
      orders: {
        total: orderStats?.total || 0,
        pending: orderStats?.pending || 0,
        toShip: orderStats?.toShip || 0,
        revenue30: Math.round((orderStats?.revenue30 || 0) * 100) / 100,
        orders30: orderStats?.orders30 || 0
      },
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customer: o.customer?.name || '',
        total: o.total,
        currency: o.currency,
        status: o.status,
        createdAt: o.createdAt
      })),
      lowStock: lowStock.map((p) => ({ id: p.id, name: p.name, totalStock: p.totalStock })),
      recent: recentDocs.map((doc) => ({
        id: doc.id,
        name: doc.name,
        slug: doc.slug,
        status: doc.status,
        updatedAt: doc.updatedAt,
        brand: doc.brand?.name || ''
      }))
    }
  });
});
