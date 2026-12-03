import { HttpError } from '../utils/errors.js';

export function notFoundApi(_req, res) {
  res.status(404).json({ error: { message: 'Not found' } });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: {
        message: err.message,
        ...(err.fields ? { fields: err.fields } : {}),
        ...(err.extra || {})
      }
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Invalid JSON' } });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { message: 'Request is too large' } });
  }
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: { message: 'Each image must be 5 MB or smaller', fields: { images: 'Each image must be 5 MB or smaller' } } });
  }
  if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: { message: 'Too many images', fields: { images: 'You can upload up to 8 images' } } });
  }
  // Prisma: malformed id, unique index violation, record missing.
  if (err?.code === 'P2023') {
    return res.status(400).json({ error: { message: 'Invalid id' } });
  }
  if (err?.code === 'P2002') {
    const target = String(err.meta?.target || '');
    const field = target.includes('slug') ? 'slug' : target.includes('email') ? 'email' : 'form';
    return res.status(409).json({
      error: { message: 'Already exists', fields: { [field]: 'Already exists' } }
    });
  }
  if (err?.code === 'P2025') {
    return res.status(404).json({ error: { message: 'Not found' } });
  }
  if (err?.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: { message: 'Origin not allowed' } });
  }

  const status = Number(err.status || err.statusCode) || 500;
  if (status >= 500) console.error(err);
  const message = status >= 500 ? 'Something went wrong' : 'Request failed';
  res.status(status).json({ error: { message } });
}
