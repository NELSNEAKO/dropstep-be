import multer from 'multer';
import { env } from '../config/env.js';

export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: env.maxImages }
}).array('images', env.maxImages);
