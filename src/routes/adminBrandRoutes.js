import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { brandWriteSchema, idParamSchema } from '../validation/schemas.js';
import * as brands from '../controllers/brandController.js';

export const adminBrandRouter = Router();

adminBrandRouter.get('/', brands.listBrands);
adminBrandRouter.post('/', validate(brandWriteSchema), brands.createBrand);
adminBrandRouter.patch('/:id', validate(idParamSchema.merge(brandWriteSchema)), brands.updateBrand);
adminBrandRouter.delete('/:id', validate(idParamSchema), brands.deleteBrand);
