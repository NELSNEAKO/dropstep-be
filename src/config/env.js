import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(serverRoot, '.env') });

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing ${name}. Copy server/.env.example to server/.env and set it.`);
  }
  return value.trim();
}

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters.');
}
if (nodeEnv === 'production' && jwtSecret.includes('replace-with')) {
  throw new Error('Replace JWT_SECRET before running in production.');
}

function money(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be a number of 0 or more.`);
  return Math.round(n * 100) / 100;
}

// How many proxies sit in front of the app (0 = none). Behind Vercel rewrites + Render it is 2,
// so the real shopper IP is used for rate limits instead of a proxy's IP.
const trustProxyRaw = (process.env.TRUST_PROXY || '0').trim();
const trustProxy = Number(trustProxyRaw);
if (!Number.isInteger(trustProxy) || trustProxy < 0 || trustProxy > 5) {
  throw new Error('TRUST_PROXY must be a whole number of proxies from 0 to 5.');
}

const origins = (process.env.CLIENT_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const sameSite = (process.env.COOKIE_SAMESITE || 'strict').trim().toLowerCase();
if (!['strict', 'lax', 'none'].includes(sameSite)) {
  throw new Error('COOKIE_SAMESITE must be strict, lax or none.');
}
if (sameSite === 'none' && process.env.COOKIE_SECURE !== 'true') {
  throw new Error('COOKIE_SAMESITE=none needs COOKIE_SECURE=true (HTTPS).');
}

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT || 4000),
  mongoUri: required('MONGODB_URI'),
  jwtSecret,
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  cookieSameSite: sameSite,
  clientOrigins: origins,
  trustProxy,
  serverRoot,
  uploadDir: path.join(serverRoot, 'uploads', 'products'),
  storeName: process.env.STORE_NAME?.trim() || 'Drop Step',
  currency: (process.env.CURRENCY?.trim() || 'USD').toUpperCase(),
  shippingFee: money('SHIPPING_FEE', 8),
  freeShippingOver: money('FREE_SHIPPING_OVER', 150),
  maxUploadBytes: 5 * 1024 * 1024,
  maxImages: 8,
  bcryptRounds: 12,
  sessionMs: 8 * 60 * 60 * 1000,
  lockMs: 15 * 60 * 1000,
  maxLoginFailures: 5
};
