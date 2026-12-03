import express from 'express';
import path from 'path';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import { api } from './routes/index.js';
import { requestLogger } from './utils/logger.js';
import { sanitizeInput } from './middleware/sanitize.js';
import { errorHandler, notFoundApi } from './middleware/errorHandler.js';
import { isSafeImageName } from './services/imageService.js';

export const app = express();

if (env.trustProxy) app.set('trust proxy', env.trustProxy);
app.disable('x-powered-by');

const directives = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  scriptSrcAttr: ["'none'"],
  styleSrc: ["'self'"],
  styleSrcAttr: ["'unsafe-inline'"],
  imgSrc: ["'self'", 'blob:', 'data:'],
  connectSrc: ["'self'"],
  fontSrc: ["'self'"],
  objectSrc: ["'none'"],
  frameSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"]
};
if (env.isProd) directives.upgradeInsecureRequests = [];

app.use(
  helmet({
    contentSecurityPolicy: { useDefaults: false, directives },
    crossOriginEmbedderPolicy: false,
    // Product photos are shown on the storefront, which can live on another domain.
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// Same-origin requests are always allowed. CLIENT_ORIGINS lists the frontend domains
// (storefront and admin) that may call the API with cookies.
app.use(
  cors((req, callback) => {
    const origin = req.get('origin');
    const self = `${req.protocol}://${req.get('host')}`;
    const allowed = !origin || origin === self || env.clientOrigins.includes(origin);
    if (!allowed) return callback(new Error('Not allowed by CORS'));
    callback(null, { origin: true, credentials: true });
  })
);

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message: 'Too many requests. Try again later.' } }
  })
);

app.use(requestLogger);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(mongoSanitize());
app.use(sanitizeInput);

app.use('/api', api);
app.use('/api', notFoundApi);

app.use(
  '/uploads/products',
  (req, res, next) => {
    if (!isSafeImageName(path.basename(req.path))) return res.status(404).end();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    next();
  },
  express.static(env.uploadDir, { index: false, dotfiles: 'deny', fallthrough: false })
);

app.get('/', (_req, res) => res.json({ data: { name: 'Drop Step API', health: '/api/health' } }));
app.use((_req, res) => res.status(404).json({ error: { message: 'Not found' } }));

app.use(errorHandler);
