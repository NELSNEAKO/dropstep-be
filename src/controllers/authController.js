import bcrypt from 'bcryptjs';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/errors.js';
import { clearAuthCookies, setSessionCookie, signSession } from '../middleware/auth.js';
import { issueCsrf } from '../middleware/csrf.js';

let dummyHashPromise;

function dummyHash() {
  if (!dummyHashPromise) dummyHashPromise = bcrypt.hash('invalid-password', env.bcryptRounds);
  return dummyHashPromise;
}

function publicAdmin(admin) {
  return {
    id: admin.id,
    email: admin.email,
    createdAt: admin.createdAt,
    lastLoginAt: admin.lastLoginAt
  };
}

export const csrf = asyncHandler(async (_req, res) => {
  const csrfToken = issueCsrf(res);
  res.json({ data: { csrfToken } });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.valid.body;
  const admin = await prisma.admin.findFirst({ where: { email } });
  const hash = admin?.passwordHash || (await dummyHash());
  const match = await bcrypt.compare(password, hash);

  if (admin?.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
    throw new HttpError(429, 'Too many attempts. Try again later.');
  }

  if (!admin || !match) {
    if (admin) {
      const failures = (admin.failedLoginCount || 0) + 1;
      const locked = failures >= env.maxLoginFailures;
      await prisma.admin.update({
        where: { id: admin.id },
        data: locked
          ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + env.lockMs) }
          : { failedLoginCount: failures }
      });
    }
    console.log('auth login failed');
    throw new HttpError(401, 'Invalid email or password');
  }

  const signedIn = await prisma.admin.update({
    where: { id: admin.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() }
  });

  setSessionCookie(res, signSession(signedIn));
  const csrfToken = issueCsrf(res);
  console.log('auth login success');
  res.json({ data: { user: publicAdmin(signedIn), csrfToken } });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookies(res);
  res.json({ data: { ok: true } });
});

export const me = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ data: { user: publicAdmin(req.admin) } });
});
