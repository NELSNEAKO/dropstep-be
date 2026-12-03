# Drop Step — Backend (API)

Express + Prisma (MongoDB) API for the Drop Step sneaker store: catalog, cart checks, guest checkout
(cash on delivery), admin auth and product photos. The storefront and admin panel live in the
separate **dropstep-frontend** repo.

| Path | What |
| --- | --- |
| `/api/...` | JSON API (public + `/api/admin/...`) |
| `/uploads/products/...` | Product photos (WebP) |
| `/` | Small JSON hello, useful as a health check |

## Requirements

- Node.js 20+
- MongoDB 6+ (MongoDB Atlas works)

## Run locally

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # set MONGODB_URI and JWT_SECRET
npm run seed                # optional: sample brands, categories, 8 products
npm run create-admin        # admin email + password (or ADMIN_EMAIL / ADMIN_PASSWORD in .env)
npm run dev                 # http://localhost:4000
```

Then start the frontend (`npm run dev` in dropstep-frontend) and open http://localhost:3000.

`npm test` runs the unit tests, `npm run lint` checks the code, `npm start` runs without watching.

> **Atlas on Windows:** if you see `querySrv ECONNREFUSED`, your DNS blocks SRV lookups. Use the
> standard `mongodb://host1,host2,host3/...` connection string from Atlas instead of `mongodb+srv://`.

## Database (Prisma)

- Schema: `prisma/schema.prisma`. Client: `import { prisma } from './src/config/db.js'`.
- **Stay on Prisma 6.** Prisma 7+ dropped MongoDB support.
- Indexes are created on startup by `ensureIndexes()` in `src/config/db.js` (MongoDB needs a sparse
  unique index for checkout idempotency, which Prisma can't express). **Don't run `prisma db push`.**
- Stock changes for one shoe size use a raw atomic MongoDB update (`incStock` in
  `src/services/orderService.js`), so two shoppers can't buy the last pair.
- After editing the schema run `npm run db:generate`. `npm run db:studio` opens a data browser.
- npm 12 blocks install scripts unless allowed: `allowScripts` in `package.json` allows Prisma
  and sharp. If your host runs an older npm, that field is ignored and installs work as usual.

## Settings (`.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `MONGODB_URI` | — | Database connection string (include the database name, e.g. `/dropstep`) |
| `JWT_SECRET` | — | 32+ random characters |
| `CLIENT_ORIGINS` | — | Comma-separated frontend origins allowed to call the API with cookies |
| `COOKIE_SECURE` | `false` | `true` in production (HTTPS) |
| `COOKIE_SAMESITE` | `strict` | `none` only if frontend and API are on unrelated domains (needs `COOKIE_SECURE=true`) |
| `TRUST_PROXY` | `0` | Number of proxies in front: `1` behind Render alone, `2` behind Vercel rewrites + Render |
| `STORE_NAME`, `CURRENCY`, `SHIPPING_FEE`, `FREE_SHIPPING_OVER` | | Store settings |

## Hosting

- Set `NODE_ENV=production`, a real `JWT_SECRET`, `COOKIE_SECURE=true`, and `TRUST_PROXY=2` when the
  frontend on Vercel forwards `/api` here (`1` if browsers call Render directly).
- Put the frontend's URL in `CLIENT_ORIGINS`, e.g. `https://dropstep.vercel.app`.
- **Cookies across domains.** Best: give the API a subdomain of the shop (`api.yourshop.com` +
  `yourshop.com`) or have the frontend host forward `/api` and `/uploads` here; then keep
  `COOKIE_SAMESITE=strict`. If they stay on unrelated domains (`*.vercel.app` + `*.onrender.com`),
  set `COOKIE_SAMESITE=none`.
- **Photos are saved on disk** in `uploads/products/`. Hosts with a temporary disk (Render free,
  Railway without a volume) lose them on every deploy: attach a persistent disk or move uploads
  to S3/Cloudinary.
- Back up MongoDB.

## Not built yet

Online payments, order emails, customer accounts, newsletter, static pages. See `placeOrder` in
`src/services/orderService.js` for where payments and emails plug in.
