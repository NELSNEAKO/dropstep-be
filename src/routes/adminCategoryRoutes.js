import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { categoryWriteSchema, idParamSchema } from '../validation/schemas.js';
import * as categories from '../controllers/categoryController.js';

export const adminCategoryRouter = Router();

adminCategoryRouter.get('/', categories.listCategories);
adminCategoryRouter.post('/', validate(categoryWriteSchema), categories.createCategory);
adminCategoryRouter.patch(
  '/:id',
  validate(idParamSchema.merge(categoryWriteSchema)),
  categories.updateCategory
);
adminCategoryRouter.delete('/:id', validate(idParamSchema), categories.deleteCategory);
