import { z } from 'zod';

export const ALLOWED_SIZES = new Set(Array.from({ length: 25 }, (_, i) => (3 + i * 0.5).toString()));

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const slug = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens');

const sizeValue = z.string().refine((value) => ALLOWED_SIZES.has(value), 'Choose a US size from 3 to 15');

const money = z
  .number({ invalid_type_error: 'Enter a price' })
  .finite()
  .positive()
  .max(100000)
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use at most 2 decimal places');

const optionalMoney = z.preprocess((value) => {
  if (value === '' || value === undefined || value === null) return null;
  if (typeof value === 'string') return Number(value);
  return value;
}, z.union([z.null(), money]));

const priceField = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() !== '') return Number(value);
  return value;
}, money);

export const productBody = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    slug,
    brandId: objectId,
    categoryIds: z.array(objectId).max(20).default([]),
    description: z.string().trim().max(5000).default(''),
    price: priceField,
    salePrice: optionalMoney,
    colorName: z.string().trim().max(40).default(''),
    colorHex: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color like #111111')
      .transform((value) => value.toLowerCase()),
    sizes: z
      .array(
        z.object({
          size: sizeValue,
          stock: z.coerce.number().int().min(0).max(9999)
        })
      )
      .min(1, 'Add at least one size')
      .max(25)
      .superRefine((sizes, ctx) => {
        const seen = new Set();
        sizes.forEach((row, index) => {
          if (seen.has(row.size)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: [index, 'size'],
              message: 'This size is already listed'
            });
          }
          seen.add(row.size);
        });
      }),
    status: z.enum(['draft', 'published', 'archived']),
    isBestSeller: z.boolean().default(false),
    isNewArrival: z.boolean().default(false),
    metaTitle: z.string().trim().max(70).default(''),
    metaDescription: z.string().trim().max(320).default(''),
    images: z
      .array(
        z.object({
          id: objectId,
          alt: z.string().trim().max(200).default(''),
          sortOrder: z.coerce.number().int().min(0).max(100),
          isPrimary: z.boolean()
        })
      )
      .max(8)
      .optional()
  })
  .superRefine((body, ctx) => {
    if (body.salePrice != null && body.salePrice >= body.price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salePrice'],
        message: 'Sale price must be lower than the price'
      });
    }
    if (body.images?.length) {
      const primary = body.images.filter((img) => img.isPrimary).length;
      if (primary !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['images'],
          message: 'Choose one primary image'
        });
      }
    }
  });

const emptyToUndefined = (value) => (value === '' || value === undefined ? undefined : value);

export const publicListSchema = z.object({
  query: z.object({
    category: z.string().trim().max(80).optional().default(''),
    brand: z.string().trim().max(80).optional().default(''),
    q: z.string().trim().max(100).optional().default(''),
    sale: z.preprocess(emptyToUndefined, z.literal('1').optional()),
    best: z.preprocess(emptyToUndefined, z.literal('1').optional()),
    new: z.preprocess(emptyToUndefined, z.literal('1').optional()),
    sort: z.enum(['price_asc', 'price_desc', 'newest']).optional().default('newest'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(24)
  }),
  params: z.object({}).optional(),
  body: z.any().optional()
});

export const slugParamSchema = z.object({
  params: z.object({
    slug: slug
  }),
  query: z.object({}).passthrough().optional(),
  body: z.any().optional()
});

export const cartSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          productId: objectId,
          size: sizeValue,
          qty: z.coerce.number().int().min(1).max(10)
        })
      )
      .max(50)
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Enter a valid email').max(200).transform((v) => v.toLowerCase()),
    password: z.string().min(1, 'Enter your password').max(200)
  })
});

export const adminListSchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional().default(''),
    status: z.preprocess(emptyToUndefined, z.enum(['draft', 'published', 'archived']).optional()),
    category: z.preprocess(emptyToUndefined, objectId.optional()),
    brand: z.preprocess(emptyToUndefined, objectId.optional()),
    stock: z.preprocess(emptyToUndefined, z.enum(['in', 'out']).optional()),
    sort: z.enum(['newest', 'name', 'price_asc', 'price_desc', 'stock']).optional().default('newest'),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(20)
  })
});

export const productWriteSchema = z.object({
  body: productBody
});

export const idParamSchema = z.object({
  params: z.object({ id: objectId })
});

export const imageParamSchema = z.object({
  params: z.object({ id: objectId, imageId: objectId })
});

export const slugCheckSchema = z.object({
  query: z.object({
    slug,
    exclude: z.preprocess(emptyToUndefined, objectId.optional())
  })
});

export const bulkSchema = z.object({
  body: z.object({
    ids: z.array(objectId).min(1).max(100),
    action: z.enum([
      'publish',
      'unpublish',
      'archive',
      'delete',
      'best_on',
      'best_off',
      'new_on',
      'new_off'
    ])
  })
});

export const brandWriteSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    slug: slug.optional()
  })
});

export const categoryWriteSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    slug: slug.optional(),
    sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0)
  })
});

export const passwordSchema = z
  .string()
  .min(12, 'Use at least 12 characters')
  .max(200)
  .refine((value) => /[a-zA-Z]/.test(value) && /\d/.test(value), 'Include a letter and a number');

const text = (max, label) => z.string({ required_error: `${label} is required` }).trim().max(max);
const requiredText = (max, label) => text(max, label).min(1, `${label} is required`);

export const checkoutSchema = z.object({
  body: z.object({
    customer: z.object({
      name: requiredText(100, 'Full name'),
      email: z
        .string()
        .trim()
        .email('Enter a valid email')
        .max(200)
        .transform((v) => v.toLowerCase()),
      phone: z
        .string()
        .trim()
        .regex(/^[0-9+()\-.\s]{6,30}$/, 'Enter a valid phone number')
    }),
    shipping: z.object({
      line1: requiredText(200, 'Address'),
      line2: text(200, 'Address line 2').default(''),
      city: requiredText(100, 'City'),
      region: text(100, 'State or province').default(''),
      postalCode: text(20, 'Postal code').default(''),
      country: requiredText(60, 'Country'),
      notes: text(500, 'Notes').default('')
    }),
    items: z
      .array(
        z.object({
          productId: objectId,
          size: sizeValue,
          qty: z.coerce.number().int().min(1).max(10)
        })
      )
      .min(1, 'Your cart is empty')
      .max(50),
    paymentMethod: z.enum(['cod'], { errorMap: () => ({ message: 'Choose a payment method' }) }),
    idempotencyKey: z
      .string()
      .regex(/^[A-Za-z0-9-]{8,64}$/)
      .optional(),
    expectedTotal: z.coerce.number().finite().min(0).max(10000000).optional()
  })
});

export const ORDER_STATUS_VALUES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export const adminOrderListSchema = z.object({
  query: z.object({
    q: z.string().trim().max(100).optional().default(''),
    status: z.preprocess(emptyToUndefined, z.enum(ORDER_STATUS_VALUES).optional()),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    per_page: z.coerce.number().int().min(1).max(100).default(20)
  })
});

export const orderUpdateSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      status: z.enum(ORDER_STATUS_VALUES).optional(),
      paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
      note: z.string().trim().max(500).optional().default('')
    })
    .refine((b) => b.status || b.paymentStatus || b.note, 'Nothing to update')
});
