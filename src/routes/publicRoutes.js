import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate.js';
import {
  cartSchema,
  checkoutSchema,
  publicListSchema,
  slugParamSchema
} from '../validation/schemas.js';
import * as publicController from '../controllers/publicController.js';
import * as orders from '../controllers/orderController.js';

const checkoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many checkout attempts. Try again later.' } }
});

export const publicRouter = Router();

publicRouter.get('/health', publicController.health);
publicRouter.get('/products', validate(publicListSchema), publicController.listProducts);
publicRouter.get('/products/:slug', validate(slugParamSchema), publicController.getProduct);
publicRouter.post('/cart/validate', validate(cartSchema), publicController.validateCart);
publicRouter.get('/categories', publicController.listCategories);
publicRouter.get('/brands', publicController.listBrands);
publicRouter.get('/store-config', orders.config);
publicRouter.post('/checkout', checkoutLimiter, validate(checkoutSchema), orders.checkout);
