import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { detectImageType } from '../utils/fileType.js';
import { HttpError } from '../utils/errors.js';
import { newObjectId } from '../utils/mongo.js';

const SAFE_NAME = /^[a-f0-9]{32}(-sm)?\.webp$/;

export function isSafeImageName(name) {
  return typeof name === 'string' && SAFE_NAME.test(name);
}

export async function ensureUploadDir() {
  await fs.mkdir(env.uploadDir, { recursive: true });
}

function sharpOptions() {
  return { limitInputPixels: 20_000_000, animated: false, failOn: 'error' };
}

export async function processUpload(buffer, index) {
  const detected = detectImageType(buffer);
  if (!detected) {
    throw new HttpError(400, 'Validation failed', {
      images: `File ${index + 1} is not a JPG, PNG, or WebP image`
    });
  }
  let meta;
  try {
    meta = await sharp(buffer, sharpOptions()).metadata();
  } catch {
    throw new HttpError(400, 'Validation failed', {
      images: `File ${index + 1} could not be read as an image`
    });
  }
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) {
    throw new HttpError(400, 'Validation failed', {
      images: `File ${index + 1} is not a JPG, PNG, or WebP image`
    });
  }

  const id = crypto.randomBytes(16).toString('hex');
  const filename = `${id}.webp`;
  const thumbFilename = `${id}-sm.webp`;
  const main = await sharp(buffer, sharpOptions())
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80, effort: 4 })
    .toBuffer();
  const thumb = await sharp(buffer, sharpOptions())
    .rotate()
    .resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 70, effort: 4 })
    .toBuffer();

  return { filename, thumbFilename, main, thumb };
}

export async function writeProcessed(processed) {
  await ensureUploadDir();
  const written = [];
  try {
    for (const file of processed) {
      if (!isSafeImageName(file.filename) || !isSafeImageName(file.thumbFilename)) {
        throw new HttpError(400, 'Could not store that image');
      }
      await fs.writeFile(path.join(env.uploadDir, file.filename), file.main, { flag: 'wx' });
      written.push(file.filename);
      await fs.writeFile(path.join(env.uploadDir, file.thumbFilename), file.thumb, { flag: 'wx' });
      written.push(file.thumbFilename);
    }
  } catch (err) {
    await Promise.all(written.map((name) => deleteUpload(name)));
    throw err;
  }
}

export async function deleteUpload(name) {
  if (!isSafeImageName(name)) return;
  await fs.unlink(path.join(env.uploadDir, name)).catch(() => {});
}

export async function deleteImageFiles(image) {
  await deleteUpload(image?.filename);
  await deleteUpload(image?.thumbFilename);
}

export function imageRecord(processed, { alt = '', sortOrder = 0, isPrimary = false } = {}) {
  return {
    id: newObjectId(),
    url: `/uploads/products/${processed.filename}`,
    thumbUrl: `/uploads/products/${processed.thumbFilename}`,
    alt,
    sortOrder,
    isPrimary,
    filename: processed.filename,
    thumbFilename: processed.thumbFilename
  };
}
