import jwt from 'jsonwebtoken';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';

export function signSession(admin) {
  return jwt.sign({ sub: String(admin.id) }, env.jwtSecret, { expiresIn: '8h' });
}

export function setSessionCookie(res, token) {
  res.cookie('ds_session', token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: '/',
    maxAge: env.sessionMs
  });
}

export function clearAuthCookies(res) {
  const common = { path: '/', sameSite: env.cookieSameSite, secure: env.cookieSecure };
  res.clearCookie('ds_session', { ...common, httpOnly: true });
  res.clearCookie('ds_csrf', common);
}

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.ds_session;
    if (!token) throw new HttpError(401, 'Please sign in');
    const payload = jwt.verify(token, env.jwtSecret);
    if (!/^[a-f\d]{24}$/i.test(String(payload.sub))) throw new HttpError(401, 'Please sign in');
    const admin = await prisma.admin.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, createdAt: true, lastLoginAt: true }
    });
    if (!admin) throw new HttpError(401, 'Please sign in');
    req.admin = admin;
    next();
  } catch (err) {
    if (err instanceof HttpError) return next(err);
    next(new HttpError(401, 'Please sign in'));
  }
}
