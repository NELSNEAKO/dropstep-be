import crypto from 'crypto';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';

const base = {
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/'
};

export function issueCsrf(res) {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie('ds_csrf', token, { ...base, httpOnly: false, maxAge: env.sessionMs });
  return token;
}

export function csrfProtect(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const cookie = req.cookies?.ds_csrf || '';
  const header = req.get('x-csrf-token') || '';
  const a = Buffer.from(cookie);
  const b = Buffer.from(header);
  if (!cookie || !header || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new HttpError(403, 'CSRF check failed'));
  }
  next();
}
