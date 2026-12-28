import { z } from 'zod'

// Helper: convierte strings vacíos a undefined
const emptyToUndefined = (val) => val === '' || val === null || val === undefined ? undefined : val
const normalizeFuelType = (val) => val === 'nafta' ? 'petrol' : val

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email').max(254),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128)
}).strict()

export const createStaffUserSchema = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(2).max(100)
}).strict()

export const changePasswordSchema = z.object({
  password: z.string().min(8).max(128)
}).strict()

export const staffUserStatusSchema = z.object({
  is_active: z.boolean()
}).strict()

export const createBrandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  category_id: z.string().uuid()
}).strict()

export const createModelSchema = z.object({
  name: z.string().trim().min(1).max(100)
}).strict()

export const brandIdSchema = z.string().uuid()
export const categoryIdSchema = z.string().uuid()

export const createListingSchema = z.object({
  category_id: z.string().uuid(),
  brand_id: z.string().uuid().optional().nullable(),
  product_model_id: z.string().uuid().optional().nullable(),
  title: z.string().min(5).max(200),
  description: z.string().max(5000).optional().nullable(),
  price_amount: z.number().min(0),
  currency: z.literal('ARS').default('ARS'),
  payment_type: z.enum(['advance', 'cash']).optional().nullable(),
  is_promotion: z.boolean().default(false),
  is_negotiable: z.boolean().default(false),
  year: z.number().int().min(1900).max(2100).optional().nullable(),
  condition: z.enum(['new', 'used', 'certified']),
  transmission: z.enum(['automatic', 'manual', 'cvt', 'semi-automatic']).optional().nullable(),
  fuel_type: z.preprocess(
    normalizeFuelType,
    z.enum(['petrol', 'diesel', 'hybrid', 'electric', 'lpg']).optional().nullable()
  ),
  engine_cc: z.number().int().positive().optional().nullable(),
  horsepower: z.number().int().positive().optional().nullable(),
  doors: z.number().int().min(2).max(5).optional().nullable(),
  color: z.string().max(50).optional().nullable(),
  mileage_km: z.number().int().min(0).optional().nullable(),
  vin: z.string().max(50).optional().nullable(),
  city: z.string().min(1).max(100),
  region: z.string().max(100).optional().nullable(),
  country: z.string().max(100).default('USA'),
  attributes: z.record(z.string(), z.any()).default({})
}).strict()

export const updateListingSchema = createListingSchema.partial()

export const listingStatusSchema = z.object({
  status: z.enum(['published', 'sold', 'out_of_stock'])
}).strict()

export const inquirySchema = z.object({
  listing_id: z.string().uuid(),
  sender_name: z.string().min(2).max(100),
  sender_email: z.string().email(),
  sender_phone: z.string().max(50).optional().nullable(),
  message: z.string().min(10).max(2000)
}).strict()

export const inquiryStatusSchema = z.object({
  status: z.string().trim().min(1).max(30)
}).strict()

export const uploadListingSchema = z.object({
  listingId: z.string().uuid().optional()
}).strict()

export const searchSchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().optional()),
  search: z.preprocess(emptyToUndefined, z.string().optional()),
  brand_id: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  model_id: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  min_price: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  max_price: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  year_from: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  year_to: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  transmission: z.preprocess(emptyToUndefined, z.string().optional()),
  fuel_type: z.preprocess(
    (val) => normalizeFuelType(emptyToUndefined(val)),
    z.string().optional()
  ),
  condition: z.preprocess(emptyToUndefined, z.string().optional()),
  city: z.preprocess(emptyToUndefined, z.string().optional()),
  sort_by: z.enum(['published_at', 'price_amount', 'year', 'avg_rating']).default('published_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(12)
}).strict().transform(({ search, ...filters }) => ({
  ...filters,
  q: filters.q ?? search
}))