import { prisma } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/errors.js';
import { pageResult } from '../utils/serialize.js';
import {
  changeOrder,
  placeOrder,
  presentOrder,
  presentReceipt,
  storeConfig
} from '../services/orderService.js';

export const config = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ data: storeConfig() });
});

export const checkout = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { order, replay } = await placeOrder(req.valid.body);
  console.log(`order ${replay ? 'replayed' : 'placed'} ${order.orderNumber}`);
  res.status(replay ? 200 : 201).json({ data: presentReceipt(order) });
});

export const listOrders = asyncHandler(async (req, res) => {
  const { q, status, page, per_page: perPage } = req.valid.query;
  const where = {};
  if (status) where.status = status;
  if (q) {
    const has = { contains: q, mode: 'insensitive' };
    where.OR = [
      { orderNumber: has },
      { customer: { is: { email: has } } },
      { customer: { is: { name: has } } },
      { customer: { is: { phone: has } } }
    ];
  }
  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * perPage,
      take: perPage
    }),
    prisma.order.count({ where })
  ]);
  res.set('Cache-Control', 'no-store');
  res.json(
    pageResult(
      rows.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customer: { name: o.customer.name, email: o.customer.email },
        itemCount: o.items.reduce((n, i) => n + i.qty, 0),
        total: o.total,
        currency: o.currency,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        createdAt: o.createdAt
      })),
      total,
      page,
      perPage
    )
  );
});

async function load(id) {
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, 'Order not found');
  return order;
}

export const getOrder = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ data: presentOrder(await load(req.valid.params.id)) });
});

export const updateOrder = asyncHandler(async (req, res) => {
  const order = await load(req.valid.params.id);
  const updated = await changeOrder(order, req.valid.body, req.admin?.email || 'admin');
  res.json({ data: presentOrder(updated) });
});
