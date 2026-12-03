import { Router } from 'express';
import { publicRouter } from './publicRoutes.js';
import { authRouter } from './authRoutes.js';
import { adminProductRouter } from './adminProductRoutes.js';
import { adminBrandRouter } from './adminBrandRoutes.js';
import { adminCategoryRouter } from './adminCategoryRoutes.js';
import { adminOrderRouter } from './adminOrderRoutes.js';
import { dashboard } from '../controllers/dashboardController.js';
import { csrfProtect } from '../middleware/csrf.js';
import { requireAuth } from '../middleware/auth.js';

export const api = Router();

api.use(publicRouter);

const admin = Router();
admin.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
admin.use(csrfProtect);
admin.use('/auth', authRouter);
admin.use(requireAuth);
admin.get('/dashboard', dashboard);
admin.use('/products', adminProductRouter);
admin.use('/brands', adminBrandRouter);
admin.use('/categories', adminCategoryRouter);
admin.use('/orders', adminOrderRouter);

api.use('/admin', admin);
