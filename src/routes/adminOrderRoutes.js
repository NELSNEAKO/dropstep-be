import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { adminOrderListSchema, idParamSchema, orderUpdateSchema } from '../validation/schemas.js';
import * as orders from '../controllers/orderController.js';

export const adminOrderRouter = Router();

adminOrderRouter.get('/', validate(adminOrderListSchema), orders.listOrders);
adminOrderRouter.get('/:id', validate(idParamSchema), orders.getOrder);
adminOrderRouter.patch('/:id', validate(orderUpdateSchema), orders.updateOrder);
