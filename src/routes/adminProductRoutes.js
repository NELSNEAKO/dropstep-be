import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../middleware/validate.js';
import { uploadImages } from '../middleware/upload.js';
import {
  adminListSchema,
  bulkSchema,
  idParamSchema,
  imageParamSchema,
  productWriteSchema,
  slugCheckSchema
} from '../validation/schemas.js';
import * as products from '../controllers/productController.js';

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many uploads. Try again later.' } }
});

export const adminProductRouter = Router();

adminProductRouter.get('/', validate(adminListSchema), products.listProducts);
adminProductRouter.get('/slug-check', validate(slugCheckSchema), products.slugCheck);
adminProductRouter.post('/bulk', validate(bulkSchema), products.bulkProducts);
adminProductRouter.post('/', validate(productWriteSchema), products.createProduct);
adminProductRouter.get('/:id', validate(idParamSchema), products.getProduct);
adminProductRouter.patch('/:id', validate(idParamSchema.merge(productWriteSchema)), products.updateProduct);
adminProductRouter.delete('/:id', validate(idParamSchema), products.deleteProduct);
adminProductRouter.post(
  '/:id/images',
  uploadLimiter,
  validate(idParamSchema),
  uploadImages,
  products.uploadProductImages
);
adminProductRouter.delete(
  '/:id/images/:imageId',
  validate(imageParamSchema),
  products.deleteProductImage
);
